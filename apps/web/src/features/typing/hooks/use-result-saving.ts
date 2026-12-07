"use client";

import type { IssuedTest, SubmittedTest, TestSetup } from "@typinglab/shared";
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, errorMessage } from "@/lib/api-client";
import { withRetry } from "@/lib/retry";

import { issueTest, submitTest, useInvalidateAnalytics } from "../api/results";
import type { TypingSession } from "../lib/typing-session";

export type SavingState =
  | { status: "guest" }
  | { status: "pending" }
  | { status: "saving" }
  | { status: "saved"; submission: SubmittedTest }
  /** A retry found it already saved: the first try's response was lost on the way back. */
  | { status: "saved-unconfirmed"; attemptId: string }
  | { status: "error"; message: string };

/**
 * Saves a signed-in user's test: the test is issued on the first keystroke (same setup and
 * seed, so the server knows exactly which text is being typed) and the event log is
 * submitted when the test finishes. The server's re-scored result is authoritative.
 */
export function useResultSaving(
  session: TypingSession,
  setup: TestSetup,
  seed: number,
  signedIn: boolean,
  /** A test the server already issued (practice drills); otherwise one is issued on demand. */
  preIssued?: IssuedTest,
): { state: SavingState; onFirstInput: () => void } {
  const issued = useRef<Promise<IssuedTest | null> | null>(null);
  const [state, setState] = useState<SavingState>(
    signedIn ? { status: "pending" } : { status: "guest" },
  );
  const invalidate = useInvalidateAnalytics();

  // A new session starts unsaved.
  const [sessionSeen, setSessionSeen] = useState(session);
  if (sessionSeen !== session) {
    setSessionSeen(session);
    setState(signedIn ? { status: "pending" } : { status: "guest" });
  }
  useEffect(() => {
    issued.current = null;
  }, [session]);

  const onFirstInput = useCallback(() => {
    if (!signedIn || issued.current) return;
    // Offline or failing issue: the test still runs; it just isn't saved.
    issued.current = preIssued
      ? Promise.resolve(preIssued)
      : issueTest(setup, seed).catch(() => null);
  }, [signedIn, setup, seed, preIssued]);

  // Each session is submitted exactly once: re-renders and effect re-runs must never send it
  // again, and a submission that outlives its session must not overwrite the next one's state.
  const submitted = useRef<TypingSession | null>(null);
  const current = useRef(session);
  useEffect(() => {
    current.current = session;
  }, [session]);

  const finished = session.result !== null;
  useEffect(() => {
    if (!finished || !signedIn || !issued.current || submitted.current === session) return;
    submitted.current = session;
    const pending = issued.current;
    const isCurrent = () => current.current === session;
    const save = async () => {
      setState({ status: "saving" });
      const test = await pending;
      if (!test) throw new Error("This test could not be registered, so it was not saved.");
      // Submissions are idempotent on the server, so transient failures (a dropped
      // connection, a restarting server) are retried for about half a minute.
      const tries = { count: 0 };
      try {
        const submission = await withRetry(() => {
          tries.count += 1;
          return submitTest(test.attemptId, session.engine.events, [...session.flags]);
        });
        if (isCurrent()) setState({ status: "saved", submission });
      } catch (error) {
        const retried = tries.count > 1;
        if (!(retried && error instanceof ApiError && error.status === 409)) throw error;
        if (isCurrent()) setState({ status: "saved-unconfirmed", attemptId: test.attemptId });
      }
      await invalidate();
    };
    save().catch((error: unknown) => {
      if (isCurrent()) setState({ status: "error", message: errorMessage(error) });
    });
  }, [finished, signedIn, session, invalidate]);

  return { state, onFirstInput };
}

import {
  buildTest,
  MAX_GUEST_TESTS,
  normalizeSetup,
  replayEvents,
  type GuestTestUpload,
  type ImportedGuestTests,
  type ImportGuestTestsRequest,
} from "@typinglab/shared";

import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { assessIntegrity, GUEST_IMPORT_FLAG } from "./tests.integrity.js";
import { testsRepository } from "./tests.repository.js";
import { appendsMatch, issueAttempt, REPLAY_RETENTION_MS, scoredAttempt } from "./tests.service.js";

/** Older than this, a date from the browser is not believed. */
const MAX_AGE_MS = 60 * 86_400_000;

/**
 * Moves the tests a visitor typed before signing up into their new account. Each is
 * re-scored from its keystrokes like any other test, but the server never issued it, so it
 * is marked (GUEST_IMPORT_FLAG) and counts for the player's own history and practice only.
 * A test that doesn't replay is left out; the rest are still saved.
 */
export async function importGuestTests(
  auth: AuthContext,
  { tests }: ImportGuestTestsRequest,
  now = new Date(),
): Promise<ImportedGuestTests> {
  if (await testsRepository.isGuest(auth.userId)) {
    throw new HttpError("FORBIDDEN", "Create an account to save your tests");
  }
  // One browser's worth per account, however often this is called.
  const room = MAX_GUEST_TESTS - (await testsRepository.countImported(auth.userId));
  let imported = 0;
  for (const test of tests) {
    if (imported >= room) break;
    if (await importOne(auth.userId, test, now)) imported += 1;
  }
  return { imported };
}

async function importOne(userId: string, test: GuestTestUpload, now: Date): Promise<boolean> {
  const setup = normalizeSetup(test.setup);
  const built = buildTest(setup, test.seed);
  if (!appendsMatch(test.events, built.moreText)) return false;
  const engine = replayEvents(built.engine, test.events);
  if (engine.status !== "finished") return false;
  const result = engine.result();
  if (result.durationMs <= 0) return false;
  const flags = assessIntegrity({
    result,
    events: test.events,
    clientFlags: [],
    // Nothing to compare the duration with: the server didn't see the test start.
    wallClockMs: result.durationMs,
  });
  if (flags.length > 0) return false;

  const finished = Date.parse(test.finishedAt);
  const completedAt = new Date(
    Math.min(now.getTime(), Math.max(now.getTime() - MAX_AGE_MS, finished)),
  );
  // Sent before (a lost reply, two tabs): saved already, or left half-way and finished now.
  const existing = await testsRepository.findAttemptOwner(test.id);
  if (existing && (existing.userId !== userId || existing.status !== "IN_PROGRESS")) return false;
  if (!existing) {
    await issueAttempt(
      userId,
      setup,
      test.seed,
      {
        context: "TEST",
        imported: {
          id: test.id,
          startedAt: new Date(completedAt.getTime() - Math.round(result.durationMs)),
        },
      },
      now,
    );
  }
  const saved = await testsRepository.saveCompletedAttempt({
    attemptId: test.id,
    userId,
    completedAt,
    integrityStatus: "VERIFIED",
    integrityFlags: [GUEST_IMPORT_FLAG],
    ...(await scoredAttempt(
      setup,
      result,
      test.events,
      completedAt,
      new Date(now.getTime() + REPLAY_RETENTION_MS),
    )),
    personalRecord: null,
    exercisePassed: null,
    exam: null,
    challenge: null,
    contest: null,
  });
  return saved !== null;
}

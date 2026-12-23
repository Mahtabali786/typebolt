"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { useAuth } from "@/features/auth/api";

import { analyticsRoot, importGuestTests } from "../api/results";
import { forgetGuestTests, readGuestTests } from "../lib/guest-history";

/** Only a new account takes this browser's tests: on a shared computer they may be anyone's. */
const NEW_ACCOUNT_MS = 60 * 60 * 1000;
/** One request at a time, however often the session is read again. */
let sending = false;

/**
 * Moves a visitor's kept tests into the account they just made, by form or by provider. If it
 * fails the tests stay here, and the next page load tries again while the account is new.
 */
export function GuestImport() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const id = user && !user.isGuest ? user.id : null;
  const createdAt = user?.createdAt;
  // A guest racer who signs up keeps the same account, which may be days old by then.
  const racer = useRef<string | null>(null);
  useEffect(() => {
    if (user?.isGuest) racer.current = user.id;
  }, [user]);
  useEffect(() => {
    if (!id || !createdAt || sending) return;
    const isNew = Date.now() - Date.parse(createdAt) < NEW_ACCOUNT_MS;
    if (!isNew && racer.current !== id) return;
    const tests = readGuestTests();
    if (tests.length === 0) return;
    sending = true;
    importGuestTests(
      tests.map(({ id: testId, setup, seed, finishedAt, events }) => ({
        id: testId,
        setup,
        seed,
        finishedAt,
        events,
      })),
    )
      .then(() => {
        forgetGuestTests(new Set(tests.map((test) => test.id)));
        return queryClient.invalidateQueries({ queryKey: analyticsRoot });
      })
      .catch(() => undefined)
      .finally(() => {
        sending = false;
      });
  }, [id, createdAt, queryClient]);
  return null;
}

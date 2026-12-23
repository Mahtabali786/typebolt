"use client";

import {
  MAX_GUEST_TESTS,
  type AnalyticsOverview,
  type EngineEvent,
  type GuestTestUpload,
  type KeyAnalytics,
  type KeyStat,
  type TestSetup,
  type TypingResult,
} from "@typinglab/shared";
import { useMemo, useSyncExternalStore } from "react";

/**
 * A visitor's last tests, kept in this browser: they fill the practice page's panels, and move
 * to the account when the visitor signs up (features/typing/components/guest-import.tsx). The
 * keystrokes are kept too, because the server scores a test only from those.
 */

const KEY = "typinglab:guest-tests";
/** Browsers allow about 5 MB per site, and the server 2 MB per request. */
const MAX_CHARS = 1_500_000;

/** Tests kept before evenness was measured have only the first three figures. */
type KeyCount = KeyStat;

export interface GuestTest extends GuestTestUpload {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  seconds: number;
  keys: Record<string, KeyCount>;
}

const NONE: readonly GuestTest[] = [];
const listeners = new Set<() => void>();
let cached: { raw: string | null; tests: readonly GuestTest[] } = { raw: null, tests: NONE };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** Stored by this code, but another version of it may have been: anything odd is dropped. */
const isGuestTest = (value: unknown): value is GuestTest =>
  isObject(value) &&
  typeof value.id === "string" &&
  typeof value.finishedAt === "string" &&
  !Number.isNaN(Date.parse(value.finishedAt)) &&
  typeof value.seed === "number" &&
  isObject(value.setup) &&
  Array.isArray(value.events) &&
  isObject(value.keys) &&
  [value.wpm, value.rawWpm, value.accuracy, value.consistency, value.seconds].every(
    (number) => typeof number === "number" && Number.isFinite(number),
  );

/** The kept tests, oldest first. The same array until they change. */
export function readGuestTests(): readonly GuestTest[] {
  let raw: string | null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return NONE;
  }
  if (raw === cached.raw) return cached.tests;
  let tests: readonly GuestTest[] = NONE;
  try {
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    if (Array.isArray(parsed)) tests = parsed.filter(isGuestTest);
  } catch {
    // Not ours to read: treated as empty.
  }
  cached = { raw, tests };
  return tests;
}

function write(tests: readonly GuestTest[]): void {
  // The newest that fit; a very long test alone may not, and is then not kept.
  let kept = tests.slice(-MAX_GUEST_TESTS);
  let text = JSON.stringify(kept);
  while (kept.length > 0 && text.length > MAX_CHARS) {
    kept = kept.slice(1);
    text = JSON.stringify(kept);
  }
  try {
    if (kept.length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, text);
  } catch {
    // Storage off or full: the result is still on screen, it just isn't kept.
  }
  for (const listener of listeners) listener();
}

export function keepGuestTest({
  setup,
  seed,
  events,
  result,
}: {
  setup: TestSetup;
  seed: number;
  events: readonly EngineEvent[];
  result: TypingResult;
}): void {
  write([
    ...readGuestTests(),
    {
      id: crypto.randomUUID(),
      finishedAt: new Date().toISOString(),
      setup,
      seed,
      events: [...events],
      wpm: result.wpm,
      rawWpm: result.rawWpm,
      accuracy: result.accuracy,
      consistency: result.consistency,
      seconds: result.durationMs / 1000,
      keys: result.keyStats,
    },
  ]);
}

/** Forgets tests that are now in the account; any typed since stay. */
export function forgetGuestTests(ids: ReadonlySet<string>): void {
  write(readGuestTests().filter((test) => !ids.has(test.id)));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Per-key statistics over the kept tests, in the shape the account's come in. */
export function guestKeys(tests: readonly GuestTest[]): KeyAnalytics[] {
  const totals = new Map<string, KeyCount>();
  for (const test of tests) {
    for (const [key, count] of Object.entries(test.keys)) {
      const total = totals.get(key) ?? { presses: 0, errors: 0, totalLatencyMs: 0 };
      totals.set(key, {
        presses: total.presses + count.presses,
        errors: total.errors + count.errors,
        totalLatencyMs: total.totalLatencyMs + count.totalLatencyMs,
      });
    }
  }
  return [...totals].map(([key, { presses, errors, totalLatencyMs }]) => ({
    key,
    presses,
    errors,
    accuracy: presses > 0 ? ((presses - errors) / presses) * 100 : 100,
    averageLatencyMs: presses > 0 ? totalLatencyMs / presses : 0,
  }));
}

const localDay = (at: string) => new Date(at).toLocaleDateString("en-CA");
const average = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/** Speed over time from the kept tests: every test, and an average per day. */
export function guestTimeline(
  tests: readonly GuestTest[],
): Pick<AnalyticsOverview, "timeline" | "tests"> {
  const days = new Map<string, GuestTest[]>();
  for (const test of tests) {
    const day = localDay(test.finishedAt);
    days.set(day, [...(days.get(day) ?? []), test]);
  }
  return {
    timeline: [...days].map(([date, list]) => ({
      date,
      tests: list.length,
      averageWpm: average(list.map((test) => test.wpm)),
      averageRawWpm: average(list.map((test) => test.rawWpm)),
      averageAccuracy: average(list.map((test) => test.accuracy)),
      averageConsistency: average(list.map((test) => test.consistency)),
    })),
    tests: tests.map((test) => ({
      at: test.finishedAt,
      wpm: test.wpm,
      rawWpm: test.rawWpm,
      accuracy: test.accuracy,
      consistency: test.consistency,
      seconds: test.seconds,
    })),
  };
}

/** The visitor's kept tests as statistics; `enabled` is false once they have an account. */
export function useGuestStats(enabled: boolean) {
  const stored = useSyncExternalStore(subscribe, readGuestTests, () => NONE);
  const tests = enabled ? stored : NONE;
  return useMemo(() => ({ runs: tests, keys: guestKeys(tests), ...guestTimeline(tests) }), [tests]);
}

"use client";

import {
  DEFAULT_TEST_SETUP,
  buildDrill,
  buildKeyReport,
  isOrdinaryText,
  nextLevel,
  normalizeSetup,
  testSetupSchema,
  type KeyReport,
  type PerformanceProfile,
  type PracticeMode,
  type PracticeSession,
} from "@typinglab/shared";

import type { GuestTest } from "@/features/typing/lib/guest-history";

import type { DrillChoice } from "../api";

/**
 * Practice for visitors: the same drill generator the server uses, run in the browser.
 * Nothing is sent or saved on the server; the level for each drill (two passes in a row
 * step up) is kept on this device only.
 */

const LEVELS_KEY = "tl_guest_practice";
/** Verdicts kept per drill: enough for the level rule (it looks at the last two). */
const KEEP = 6;

/** A visitor has no history: no weak keys, no baseline. */
const EMPTY_PROFILE: PerformanceProfile = {
  tests: 0,
  baseline: { wpm: null, accuracy: null, consistency: null },
  weakKeys: [],
  weakCombinations: [],
  difficultWords: [],
  findings: [],
  recommendedModes: [],
};

interface Verdict {
  level: number;
  passed: boolean;
  at?: string;
  keys?: string[];
}
type Verdicts = Partial<Record<PracticeMode, Verdict[]>>;

function readVerdicts(): Verdicts {
  try {
    const raw = localStorage.getItem(LEVELS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** The level a visitor's next drill of this mode uses. */
export function guestLevel(mode: PracticeMode): number {
  const recent = readVerdicts()[mode];
  return nextLevel(Array.isArray(recent) ? recent : []);
}

/** Records a visitor's verdict on a drill (this device only). */
export function recordGuestVerdict(
  mode: PracticeMode,
  level: number,
  passed: boolean,
  keys: readonly string[] = [],
): void {
  try {
    const all = readVerdicts();
    all[mode] = [
      { level, passed, at: new Date().toISOString(), keys: [...keys] },
      ...(all[mode] ?? []),
    ].slice(0, KEEP);
    localStorage.setItem(LEVELS_KEY, JSON.stringify(all));
  } catch {
    // Storage off (private mode): levels just don't carry over.
  }
}

/**
 * How each key does in the visitor's kept tests, in the language of the latest one: the same
 * report the server makes for an account. Drills aren't kept, only whether they passed.
 */
export function guestKeyReport(tests: readonly GuestTest[]): KeyReport {
  const language = tests.at(-1)?.setup.language ?? "en";
  const runs = tests
    .filter(({ setup }) => setup.language === language && isOrdinaryText(setup))
    .map((test) => ({
      at: test.finishedAt,
      wpm: test.wpm,
      accuracy: test.accuracy,
      keys: test.keys,
    }))
    .reverse();
  const recentDrills = Object.entries(readVerdicts())
    .flatMap(([mode, verdicts]) =>
      (Array.isArray(verdicts) ? verdicts : []).flatMap(({ at, keys, level, passed }) =>
        at && keys ? [{ at, keys, level, passed, mode: mode as PracticeMode }] : [],
      ),
    )
    .sort((a, b) => b.at.localeCompare(a.at));
  return { ...buildKeyReport(language, runs, []), recentDrills };
}

/** A drill built in the browser, shaped like one the server issues. */
export function guestDrill(
  { mode, keys, minutes, language = "en" }: DrillChoice,
  /** The visitor's average speed: how long a drill lasts, and its target. */
  averageWpm: number | null = null,
): PracticeSession {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const level = guestLevel(mode);
  const drill = buildDrill({
    mode,
    level,
    seed,
    language,
    profile: {
      ...EMPTY_PROFILE,
      baseline: { ...EMPTY_PROFILE.baseline, wpm: averageWpm },
    },
    focusKeys: keys,
    minutes,
  });
  const setup = normalizeSetup(
    testSetupSchema.parse({
      ...DEFAULT_TEST_SETUP,
      mode: "custom",
      customText: drill.text,
      language,
      stopOnError: drill.stopOnError,
    }),
  );
  return {
    attemptId: crypto.randomUUID(),
    seed,
    setup,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    drill: {
      mode: drill.mode,
      basedOn: drill.basedOn,
      title: drill.title,
      description: drill.description,
      focusKeys: drill.focusKeys,
      level: drill.level,
      targets: drill.targets,
    },
  };
}

import type { LanguageCode } from "../constants/typing.js";
import type { KeyMeasure, KeyPoint, KeyReport, KeyReportKey } from "../contracts/practice.js";
import type { KeyStat } from "../engine/types.js";
import { keyBenchmark, wpmForPressMs, type KeyBenchmark } from "./benchmarks.js";

/**
 * How each key is doing, from the typing itself: measured from ordinary tests (drills are
 * easier: they repeat the key), compared with the typing before, and rated against what a
 * typing speed asks of it. Pure, so the server and a visitor's browser give the same answer.
 */

/** Fewer presses than this say nothing about a key. */
export const KEY_MIN_PRESSES = 15;
/** A key is judged on its latest presses: tests are added until there are this many. */
const WINDOW_PRESSES = 80;
const HISTORY_POINTS = 12;
const AVERAGE_TESTS = 10;
const MIN_DRILL_PRESSES = 5;
const MIN_TIMED = 10;

/** Running text typed the usual way: code, the keypad and special rules time keys differently. */
export const isOrdinaryText = (setup: { mode: string; wordSet: string; challenge: string }) =>
  setup.mode !== "code" &&
  setup.wordSet !== "numpad" &&
  (setup.challenge === "standard" || setup.challenge === "no-backspace");

export interface KeyRun {
  at: string;
  wpm: number;
  accuracy: number;
  keys: Readonly<Record<string, KeyStat>>;
}

export interface KeyDrillRun extends Pick<KeyRun, "at" | "keys"> {
  mode: KeyReport["recentDrills"][number]["mode"];
  level: number;
  passed: boolean;
  focusKeys: readonly string[];
}

type Sums = Record<
  | "presses"
  | "errors"
  | "totalLatencyMs"
  | "missed"
  | "hesitations"
  | "timed"
  | "cappedMs"
  | "cappedSquaredMs",
  number
>;

const none = (): Sums => ({
  presses: 0,
  errors: 0,
  totalLatencyMs: 0,
  missed: 0,
  hesitations: 0,
  timed: 0,
  cappedMs: 0,
  cappedSquaredMs: 0,
});

function add(into: Sums, stat: KeyStat): Sums {
  for (const name of Object.keys(into) as (keyof Sums)[]) into[name] += stat[name] ?? 0;
  return into;
}

/** Letters, digits and punctuation; upper and lower case are the same key. */
function byKey(stats: Readonly<Record<string, KeyStat>>): Map<string, Sums> {
  const keys = new Map<string, Sums>();
  for (const [char, stat] of Object.entries(stats)) {
    if (!/^[\p{L}\p{Nd}\p{P}]$/u.test(char)) continue;
    const key = char.toLowerCase();
    keys.set(key, add(keys.get(key) ?? none(), stat));
  }
  return keys;
}

const due = (sums: Sums) => sums.presses + sums.missed;

function measure(sums: Sums): KeyMeasure {
  const presses = due(sums);
  const errors = sums.errors + sums.missed;
  const mean = sums.timed > 0 ? sums.cappedMs / sums.timed : 0;
  const variance = sums.timed > 0 ? sums.cappedSquaredMs / sums.timed - mean * mean : 0;
  const enough = sums.timed >= MIN_TIMED && mean > 0;
  return {
    presses,
    errors,
    accuracy: presses > 0 ? ((presses - errors) / presses) * 100 : 100,
    responseMs: sums.presses > 0 ? sums.totalLatencyMs / sums.presses : 0,
    consistency: enough
      ? Math.max(0, Math.min(100, 100 * (1 - Math.sqrt(Math.max(0, variance)) / mean)))
      : null,
    hesitations: enough ? (sums.hesitations / sums.timed) * 100 : null,
  };
}

const point = (at: string, sums: Sums): KeyPoint => {
  const { accuracy, responseMs } = measure(sums);
  return { at, accuracy, responseMs };
};

const mean = (values: readonly number[]) =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

/** Both lists newest first. */
export function buildKeyReport(
  language: LanguageCode,
  runs: readonly KeyRun[],
  drills: readonly KeyDrillRun[],
): KeyReport {
  const tests = runs.map((run) => ({ at: run.at, keys: byKey(run.keys) }));
  const practised = drills.map((drill) => ({ ...drill, sums: byKey(drill.keys) }));
  const names = new Set(tests.flatMap((test) => [...test.keys.keys()]));

  const keys = [...names].map((key): KeyReportKey => {
    const windows = [none(), none()];
    const chunks: { at: string; sums: Sums }[] = [];
    let filling = 0;
    for (const test of tests) {
      const sums = test.keys.get(key);
      if (!sums) continue;
      const window = windows[filling];
      if (window) {
        add(window, sums);
        if (due(window) >= WINDOW_PRESSES) filling++;
      }
      // History: tests joined until each point rests on enough presses.
      const chunk = chunks.at(-1);
      if (chunk && due(chunk.sums) < KEY_MIN_PRESSES) add(chunk.sums, sums);
      else chunks.push({ at: test.at, sums: add(none(), sums) });
    }
    const [current = none(), previous = none()] = windows;

    const sessions = practised.flatMap((drill) => {
      const sums = drill.focusKeys.includes(key) ? drill.sums.get(key) : undefined;
      return sums && due(sums) >= MIN_DRILL_PRESSES ? [point(drill.at, sums)] : [];
    });
    const latest = sessions[0];
    const first = sessions.at(-1);
    return {
      key,
      current: measure(current),
      previous: due(previous) >= KEY_MIN_PRESSES ? measure(previous) : null,
      history: chunks
        .filter((chunk) => due(chunk.sums) >= KEY_MIN_PRESSES)
        .slice(0, HISTORY_POINTS)
        .reverse()
        .map((chunk) => point(chunk.at, chunk.sums)),
      drills: first && latest ? { sessions: sessions.length, first, latest } : null,
    };
  });

  const recent = runs.slice(0, AVERAGE_TESTS);
  return {
    language,
    tests: runs.length,
    averageWpm: mean(recent.map((run) => run.wpm)),
    averageAccuracy: mean(recent.map((run) => run.accuracy)),
    keys: keys.sort((a, b) => a.key.localeCompare(b.key)),
    recentDrills: drills.slice(0, 20).map(({ at, mode, level, passed, focusKeys }) => ({
      at,
      mode,
      level,
      passed,
      keys: [...focusKeys],
    })),
  };
}

// --- Ratings -----------------------------------------------------------------------------

export const KEY_RATINGS = ["excellent", "good", "needs-improvement", "weak"] as const;
export type KeyRating = (typeof KEY_RATINGS)[number];

export interface RatedKey extends KeyReportKey {
  rating: KeyRating;
  accuracyRating: KeyRating;
  speedRating: KeyRating;
  /** Steps below the benchmark (0 or less: it meets it). */
  accuracyShortfall: number;
  speedShortfall: number;
  /** The typing speed this key's response time belongs to. */
  keyWpm: number;
}

const rate = (shortfall: number): KeyRating =>
  shortfall <= 0
    ? "excellent"
    : shortfall <= 1
      ? "good"
      : shortfall <= 2
        ? "needs-improvement"
        : "weak";

const worse = (a: KeyRating, b: KeyRating) =>
  KEY_RATINGS.indexOf(a) >= KEY_RATINGS.indexOf(b) ? a : b;

/** One measurement against a benchmark. */
export function rateMeasure(measured: KeyMeasure, benchmark: KeyBenchmark) {
  const accuracyShortfall = (benchmark.accuracy - measured.accuracy) / benchmark.accuracyStep;
  const speedShortfall = (measured.responseMs - benchmark.responseMs) / benchmark.responseStepMs;
  // "Weak" is a habit: one or two slips on a rarely typed key are not.
  const accuracyRating =
    measured.errors < 3 && rate(accuracyShortfall) === "weak"
      ? "needs-improvement"
      : rate(accuracyShortfall);
  const speedRating = rate(speedShortfall);
  return {
    rating: worse(accuracyRating, speedRating),
    accuracyRating,
    speedRating,
    accuracyShortfall,
    speedShortfall,
    keyWpm: wpmForPressMs(measured.responseMs),
  };
}

/** Keys with enough presses, weakest first, and the ones still waiting for more. */
export function rateKeys(
  report: KeyReport,
  benchmarkWpm: number,
): { rated: RatedKey[]; unrated: string[]; benchmark: KeyBenchmark } {
  const benchmark = keyBenchmark(benchmarkWpm);
  const cost = (key: RatedKey) => {
    const short = Math.max(0, key.accuracyShortfall) + Math.max(0, key.speedShortfall);
    return short > 0 ? short : key.accuracyShortfall + key.speedShortfall;
  };
  const rated = report.keys
    .filter((key) => key.current.presses >= KEY_MIN_PRESSES)
    .map((key): RatedKey => ({ ...key, ...rateMeasure(key.current, benchmark) }))
    .sort(
      (a, b) => KEY_RATINGS.indexOf(b.rating) - KEY_RATINGS.indexOf(a.rating) || cost(b) - cost(a),
    );
  return {
    rated,
    unrated: report.keys
      .filter((key) => key.current.presses < KEY_MIN_PRESSES)
      .map((key) => key.key),
    benchmark,
  };
}

/** Good enough for the benchmark. */
export const keyIsReady = (key: Pick<RatedKey, "rating">) =>
  key.rating === "excellent" || key.rating === "good";

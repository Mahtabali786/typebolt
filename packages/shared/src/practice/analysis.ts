import type { KeyAnalytics } from "../contracts/analytics.js";
import type {
  Finding,
  FindingKind,
  FindingSeverity,
  PerformanceProfile,
} from "../contracts/practice.js";
import type { PracticeMode } from "./modes.js";

/**
 * Turns a user's recent statistics into weaknesses and practice recommendations. Pure and
 * deterministic: the same statistics always give the same profile, so recommendations can
 * be explained, tested and used without any AI provider.
 */

export interface RecentTest {
  wpm: number;
  accuracy: number;
  consistency: number;
  durationMs: number;
}

export interface PerformanceInput {
  /** Per-key statistics over the analysis window. */
  keys: readonly KeyAnalytics[];
  /** Per letter-pair statistics over the same window. */
  bigrams: readonly KeyAnalytics[];
  /** Verified regular tests, newest first. */
  recent: readonly RecentTest[];
  /** Expected → typed letter swaps, most frequent first. */
  substitutions: readonly { expected: string; typed: string; count: number }[];
  /** Words typed wrongly, most frequent first. */
  words: readonly { word: string; count: number }[];
}

/** Every threshold in one place (documented in docs/PRACTICE.md). */
export const ANALYSIS_THRESHOLDS = {
  minKeyPresses: 15,
  minPairPresses: 8,
  minClassPresses: 12,
  /** A key is weak below the user's own average by this many points, or below the floor. */
  weakKeyGap: 2.5,
  weakKeyFloor: 92,
  /** A key is slow above this multiple of the user's median key time. */
  slowKeyFactor: 1.35,
  weakPairGap: 5,
  slowPairFactor: 1.5,
  classGap: 4,
  decliningDrop: 1.5,
  inconsistentConsistency: 70,
  inconsistentWpmVariation: 0.15,
  lowAccuracy: 94,
  readyForSpeedAccuracy: 96,
  staminaDrop: 0.92,
  staminaLongMs: 55_000,
  difficultWordCount: 2,
} as const;

const T = ANALYSIS_THRESHOLDS;
const SEVERITY_ORDER: Record<FindingSeverity, number> = { high: 0, medium: 1, low: 2 };
const KIND_ORDER: readonly FindingKind[] = [
  "declining-accuracy",
  "low-accuracy",
  "weak-keys",
  "weak-combinations",
  "difficult-words",
  "inconsistent-speed",
  "capitalization",
  "punctuation",
  "numbers",
  "stamina",
  "ready-for-speed",
];

interface Totals {
  presses: number;
  errors: number;
  latency: number;
}

const accuracyOf = (totals: Totals) =>
  totals.presses === 0 ? 100 : ((totals.presses - totals.errors) / totals.presses) * 100;

function add(into: Totals, key: KeyAnalytics): void {
  into.presses += key.presses;
  into.errors += key.errors;
  into.latency += key.averageLatencyMs * key.presses;
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

const mean = (values: readonly number[]) =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

const round1 = (value: number) => Math.round(value * 10) / 10;

const severityFromGap = (gap: number, high: number, medium: number): FindingSeverity =>
  gap >= high ? "high" : gap >= medium ? "medium" : "low";

const LETTER = /^\p{L}$/u;
const CAPITAL = /^\p{Lu}$/u;
const DIGIT = /^\p{Nd}$/u;
const PUNCTUATION = /^\p{P}$/u;

/** Letters merged across case: "T" and "t" are one physical key. */
function letterStats(keys: readonly KeyAnalytics[]): Map<string, Totals> {
  const letters = new Map<string, Totals>();
  for (const key of keys) {
    if (!LETTER.test(key.key)) continue;
    const id = key.key.toLowerCase();
    const totals = letters.get(id) ?? { presses: 0, errors: 0, latency: 0 };
    add(totals, key);
    letters.set(id, totals);
  }
  return letters;
}

function classTotals(keys: readonly KeyAnalytics[], pattern: RegExp): Totals {
  const totals = { presses: 0, errors: 0, latency: 0 };
  for (const key of keys) if (pattern.test(key.key)) add(totals, key);
  return totals;
}

export function analyzePerformance(input: PerformanceInput): PerformanceProfile {
  const findings: Finding[] = [];
  const recent = input.recent;
  const baseline = {
    wpm: mean(recent.map((test) => test.wpm)),
    accuracy: mean(recent.map((test) => test.accuracy)),
    consistency: mean(recent.map((test) => test.consistency)),
  };

  // --- Weak and slow keys ----------------------------------------------------------------
  const letters = letterStats(input.keys);
  const letterTotals = { presses: 0, errors: 0, latency: 0 };
  for (const totals of letters.values()) {
    letterTotals.presses += totals.presses;
    letterTotals.errors += totals.errors;
    letterTotals.latency += totals.latency;
  }
  const overall = accuracyOf(letterTotals);
  const measured = [...letters].filter(([, totals]) => totals.presses >= T.minKeyPresses);
  const medianLatency = median(measured.map(([, totals]) => totals.latency / totals.presses));

  const mistyped = measured
    .map(([key, totals]) => ({ key, accuracy: accuracyOf(totals) }))
    .filter((item) => item.accuracy < overall - T.weakKeyGap || item.accuracy < T.weakKeyFloor)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);
  const slow = measured
    .map(([key, totals]) => ({ key, latency: totals.latency / totals.presses }))
    .filter((item) => medianLatency > 0 && item.latency > medianLatency * T.slowKeyFactor)
    .sort((a, b) => b.latency - a.latency)
    .slice(0, 3);
  const weakKeys = [
    ...new Set([...mistyped.map((item) => item.key), ...slow.map((item) => item.key)]),
  ].slice(0, 6);

  if (weakKeys.length > 0) {
    const worst = mistyped[0];
    const gap = worst ? overall - worst.accuracy : 0;
    const parts = [];
    if (mistyped.length > 0) {
      parts.push(
        `Most missed: ${mistyped.map((item) => `${item.key} (${item.accuracy.toFixed(0)}%)`).join(", ")}, against ${overall.toFixed(0)}% overall.`,
      );
    }
    if (slow.length > 0) {
      parts.push(`Slowest to reach: ${slow.map((item) => item.key).join(", ")}.`);
    }
    findings.push({
      kind: "weak-keys",
      severity: mistyped.length > 0 ? severityFromGap(gap, 8, 4) : "low",
      mode: "weak-keys",
      title: "Some keys cost you more than others",
      detail: parts.join(" "),
      keys: weakKeys,
    });
  }

  // --- Weak and slow letter pairs --------------------------------------------------------
  const pairs = input.bigrams.filter((pair) => pair.presses >= T.minPairPresses);
  const pairMedian = median(pairs.map((pair) => pair.averageLatencyMs));
  const weakPairs = pairs
    .filter((pair) => pair.accuracy < overall - T.weakPairGap)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);
  const slowPairs = pairs
    .filter((pair) => pairMedian > 0 && pair.averageLatencyMs > pairMedian * T.slowPairFactor)
    .sort((a, b) => b.averageLatencyMs - a.averageLatencyMs)
    .slice(0, 3);
  const weakCombinations = [
    ...new Set([...weakPairs.map((pair) => pair.key), ...slowPairs.map((pair) => pair.key)]),
  ].slice(0, 6);
  if (weakCombinations.length > 0) {
    const worst = weakPairs[0];
    findings.push({
      kind: "weak-combinations",
      severity: worst ? severityFromGap(overall - worst.accuracy, 15, 8) : "low",
      mode: "finger-coordination",
      title: "Some letter pairs trip you up",
      detail:
        weakPairs.length > 0
          ? `Pairs typed least accurately: ${weakPairs.map((pair) => `${pair.key} (${pair.accuracy.toFixed(0)}%)`).join(", ")}.`
          : `Slowest transitions: ${slowPairs.map((pair) => pair.key).join(", ")}.`,
      keys: weakCombinations,
    });
  }

  // --- Accuracy trend ------------------------------------------------------------------------
  if (recent.length >= 6) {
    const half = Math.min(5, Math.floor(recent.length / 2));
    const latest = mean(recent.slice(0, half).map((test) => test.accuracy)) ?? 0;
    const earlier = mean(recent.slice(half, half * 2).map((test) => test.accuracy)) ?? 0;
    const drop = earlier - latest;
    if (drop >= T.decliningDrop) {
      findings.push({
        kind: "declining-accuracy",
        severity: severityFromGap(drop, 4, 2.5),
        mode: "accuracy",
        title: "Accuracy is slipping",
        detail: `Your last ${String(half)} tests averaged ${latest.toFixed(1)}%, down from ${earlier.toFixed(1)}% in the ${String(half)} before.`,
        keys: [],
      });
    }
  }
  if (baseline.accuracy !== null && baseline.accuracy < T.lowAccuracy) {
    findings.push({
      kind: "low-accuracy",
      severity: severityFromGap(T.lowAccuracy - baseline.accuracy, 6, 3),
      mode: "accuracy",
      title: "Accuracy is holding back your speed",
      detail: `Recent tests average ${baseline.accuracy.toFixed(1)}% accuracy. Every mistake costs a correction; aim for ${String(T.lowAccuracy)}% or better before pushing speed.`,
      keys: [],
    });
  }

  // --- Consistency -----------------------------------------------------------------------------
  const window = recent.slice(0, 10);
  const averageConsistency = mean(window.map((test) => test.consistency));
  const wpmMean = mean(window.map((test) => test.wpm));
  const wpmSpread =
    window.length >= 5 && wpmMean
      ? Math.sqrt(mean(window.map((test) => (test.wpm - wpmMean) ** 2)) ?? 0) / wpmMean
      : 0;
  if (
    (averageConsistency !== null && averageConsistency < T.inconsistentConsistency) ||
    wpmSpread > T.inconsistentWpmVariation
  ) {
    findings.push({
      kind: "inconsistent-speed",
      severity:
        averageConsistency !== null && averageConsistency < T.inconsistentConsistency - 10
          ? "high"
          : "medium",
      mode: "stamina",
      title: "Your pace is uneven",
      detail:
        averageConsistency !== null && averageConsistency < T.inconsistentConsistency
          ? `Speed within your tests varies a lot (consistency ${averageConsistency.toFixed(0)}%). A steady rhythm is faster over a whole test than bursts and pauses.`
          : `Your speed changes a lot from test to test (±${(wpmSpread * 100).toFixed(0)}%).`,
      keys: [],
    });
  }

  // --- Character classes -----------------------------------------------------------------------
  const classes: {
    kind: "capitalization" | "punctuation" | "numbers";
    pattern: RegExp;
    label: string;
  }[] = [
    { kind: "capitalization", pattern: CAPITAL, label: "capital letters" },
    { kind: "punctuation", pattern: PUNCTUATION, label: "punctuation" },
    { kind: "numbers", pattern: DIGIT, label: "numbers" },
  ];
  for (const { kind, pattern, label } of classes) {
    const totals = classTotals(input.keys, pattern);
    if (totals.presses < T.minClassPresses) continue;
    const gap = overall - accuracyOf(totals);
    if (gap < T.classGap) continue;
    findings.push({
      kind,
      severity: severityFromGap(gap, 10, 6),
      mode: kind,
      title: `Trouble with ${label}`,
      detail: `${accuracyOf(totals).toFixed(0)}% accuracy on ${label}, against ${overall.toFixed(0)}% on letters.`,
      keys: [],
    });
  }

  // --- Repeated word mistakes ------------------------------------------------------------------
  const difficultWords = input.words
    .filter((entry) => entry.count >= T.difficultWordCount)
    .slice(0, 8)
    .map((entry) => entry.word);
  if (difficultWords.length > 0) {
    findings.push({
      kind: "difficult-words",
      severity: difficultWords.length >= 5 ? "medium" : "low",
      mode: "difficult-words",
      title: "Some words keep catching you",
      detail: `You've mistyped ${difficultWords.slice(0, 5).join(", ")} more than once.`,
      keys: [],
    });
  }

  // --- Stamina: long tests noticeably slower than short ones -----------------------------------
  const long = recent.filter((test) => test.durationMs >= T.staminaLongMs);
  const short = recent.filter((test) => test.durationMs < T.staminaLongMs);
  const longWpm = mean(long.map((test) => test.wpm));
  const shortWpm = mean(short.map((test) => test.wpm));
  if (
    long.length >= 2 &&
    short.length >= 2 &&
    longWpm !== null &&
    shortWpm &&
    longWpm < shortWpm * T.staminaDrop
  ) {
    findings.push({
      kind: "stamina",
      severity: longWpm < shortWpm * 0.85 ? "medium" : "low",
      mode: "stamina",
      title: "You slow down in longer tests",
      detail: `About ${longWpm.toFixed(0)} wpm in tests of a minute or more, against ${shortWpm.toFixed(0)} wpm in short ones.`,
      keys: [],
    });
  }

  // --- Ready for speed: accurate, nothing serious left --------------------------------------
  const serious = findings.some((finding) => finding.severity !== "low");
  if (!serious && baseline.accuracy !== null && baseline.accuracy >= T.readyForSpeedAccuracy) {
    findings.push({
      kind: "ready-for-speed",
      severity: "low",
      mode: "speed",
      title: "Accuracy is solid — time to push speed",
      detail: `At ${baseline.accuracy.toFixed(1)}% accuracy you can afford to type a little faster than feels comfortable.`,
      keys: [],
    });
  }

  findings.sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind),
  );
  const recommendedModes: PracticeMode[] = [
    ...new Set(findings.map((finding) => finding.mode)),
  ].slice(0, 3);

  return {
    tests: recent.length,
    baseline: {
      wpm: baseline.wpm === null ? null : round1(baseline.wpm),
      accuracy: baseline.accuracy === null ? null : round1(baseline.accuracy),
      consistency: baseline.consistency === null ? null : round1(baseline.consistency),
    },
    weakKeys,
    weakCombinations,
    difficultWords,
    findings,
    recommendedModes: recommendedModes.length > 0 ? recommendedModes : ["accuracy"],
  };
}

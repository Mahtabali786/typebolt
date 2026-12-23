import type { KeyReport } from "../contracts/practice.js";
import type { RatedKey } from "./key-report.js";
import type { PracticeMode } from "./modes.js";

/**
 * The next practice session: which keys, what to put first, and which drills in what order.
 * It starts with isolated keys when they are weak and with running text when they are nearly
 * there, and moves along as drills on those keys pass or fail.
 */

export const PLAN_KEYS = 3;

export type PracticePriority = "accuracy" | "speed" | "consistency";

export interface KeyPlanStep {
  mode: PracticeMode;
  keys: string[];
  minutes: number;
}

export interface KeyPlan {
  keys: string[];
  priority: PracticePriority;
  /** The keys the priority is about: a slow but accurate key isn't one of the mistakes. */
  because: string[];
  steps: KeyPlanStep[];
  /** What the last drills on these keys changed: harder drills, easier ones, or nothing. */
  adjusted: "up" | "down" | null;
}

/** From one key alone to all of them in running text. */
const LADDER = [
  "single-key",
  "key-combinations",
  "weak-keys",
  "sentences",
  "mixed-keys",
] as const satisfies readonly PracticeMode[];

const START = { weak: 0, "needs-improvement": 1, good: 2, excellent: 3 } as const;

const isLetter = (key: string) => /^\p{L}$/u.test(key);

/** The letters to work on: the weakest that don't meet the benchmark. */
export const keysToPractise = (rated: readonly RatedKey[]): string[] =>
  rated
    .filter((key) => key.rating !== "excellent" && isLetter(key.key))
    .slice(0, PLAN_KEYS)
    .map((key) => key.key);

export function planForKeys(
  keys: readonly string[],
  rated: readonly RatedKey[],
  recentDrills: KeyReport["recentDrills"],
): KeyPlan {
  const known = rated.filter((key) => keys.includes(key.key));
  const accuracy = known.reduce((sum, key) => sum + Math.max(0, key.accuracyShortfall), 0);
  const speed = known.reduce((sum, key) => sum + Math.max(0, key.speedShortfall), 0);
  const close = known.length > 0 && known.every((key) => START[key.rating] >= START.good);
  // Nothing far off: even typing is what is left. Otherwise whichever costs more; a tie
  // (or nothing measured yet) goes to accuracy, because speed follows it.
  const priority: PracticePriority = close
    ? "consistency"
    : speed > accuracy
      ? "speed"
      : "accuracy";

  const start = known.length === 0 ? 1 : Math.min(...known.map((key) => START[key.rating]));
  const lastTwo = recentDrills
    .filter((drill) => drill.keys.filter((key) => keys.includes(key)).length * 2 >= keys.length)
    .slice(0, 2);
  const adjusted =
    keys.length === 0 || lastTwo.length < 2
      ? null
      : lastTwo.every((drill) => drill.passed)
        ? "up"
        : lastTwo.every((drill) => !drill.passed)
          ? "down"
          : null;
  const shift = adjusted === "up" ? 1 : adjusted === "down" ? -1 : 0;
  const at = Math.max(0, Math.min(LADDER.length - 2, start + shift));

  const ladder: PracticeMode[] = LADDER.slice(at, at + 2);
  const finishers: Record<PracticePriority, readonly PracticeMode[]> = {
    accuracy: ["accuracy"],
    speed: ["speed"],
    consistency: ["sentences", "mixed-keys", "weak-keys"],
  };
  const last = finishers[priority].find((mode) => !ladder.includes(mode)) ?? "accuracy";
  const because = known
    .filter((key) =>
      priority === "accuracy"
        ? key.accuracyShortfall > 0
        : priority === "speed"
          ? key.speedShortfall > 0
          : true,
    )
    .map((key) => key.key);
  return {
    keys: [...keys],
    priority,
    because,
    adjusted,
    steps: [...ladder, last].map((mode) => ({
      mode,
      keys: [...keys],
      // One key over and over is tiring: short. Weak keys get longer on the rest.
      minutes: mode === "single-key" ? 1 : start === START.weak || start === 1 ? 2 : 1,
    })),
  };
}

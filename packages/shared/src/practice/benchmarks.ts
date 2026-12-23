/**
 * What a key has to do at a typing speed: how fast and how accurate. The figures come from
 * a published study of 168,960 people (136 million keystrokes): Dhakal, Feit, Kristensson
 * and Oulasvirta, "Observations on Typing from 136 Million Keystrokes", CHI 2018, tables 3
 * and 4. How they are used is written up in docs/PRACTICE.md.
 */

/** Groups of typists: average speed and average time between two key presses. */
const PRESS_TIMES = [
  { wpm: 20.91, ms: 481.03 },
  { wpm: 46.5, ms: 245.8 },
  { wpm: 56.5, ms: 197.8 },
  { wpm: 68.35, ms: 161.9 },
  { wpm: 89.56, ms: 121.7 },
] as const;

/**
 * The slowest tenth, everyone, and the fastest tenth. `errors` is the share of key presses
 * spent on corrections plus the mistakes left in; the spreads are standard deviations
 * between people of that speed (`timeSpread` as a share of the time; the study's figure for
 * everyone mixes all speeds, so the middle group's is read off the line between the others).
 */
const TYPISTS = [
  { wpm: 20.91, errors: 9.05 + 1.78, errorSpread: 6.85, timeSpread: 123.36 / 481.03 },
  { wpm: 51.56, errors: 6.31 + 1.17, errorSpread: 4.48, timeSpread: 0.186 },
  { wpm: 89.56, errors: 3.4 + 0.71, errorSpread: 2.05, timeSpread: 11.96 / 121.7 },
] as const;

/** Straight lines between the points; flat beyond the ends (nothing was measured there). */
function between<T extends { wpm: number }>(
  points: readonly T[],
  wpm: number,
  value: (point: T) => number,
): number {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return 0;
  if (wpm <= first.wpm) return value(first);
  if (wpm >= last.wpm) return value(last);
  const index = points.findIndex((point) => point.wpm >= wpm);
  const high = points[index] ?? last;
  const low = points[index - 1] ?? first;
  const share = (wpm - low.wpm) / (high.wpm - low.wpm);
  return value(low) + (value(high) - value(low)) * share;
}

/** The average time between presses for people who type this fast. */
export function pressMsAt(wpm: number): number {
  const speed = Math.max(1, wpm);
  // Speed × time barely changes with speed, so that is what is read between the groups.
  return between(PRESS_TIMES, speed, (point) => point.wpm * point.ms) / speed;
}

/** The typing speed a press time belongs to: the inverse of `pressMsAt`. */
export function wpmForPressMs(ms: number): number {
  let low = 1;
  let high = 400;
  for (let step = 0; step < 40; step++) {
    const middle = (low + high) / 2;
    if (pressMsAt(middle) > ms) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export interface KeyBenchmark {
  wpm: number;
  /** Typical time before a press at this speed. */
  responseMs: number;
  /** Typical share of right presses at this speed, in percent. */
  accuracy: number;
  /** One step below the benchmark: the normal spread between people of this speed. */
  responseStepMs: number;
  accuracyStep: number;
}

export function keyBenchmark(wpm: number): KeyBenchmark {
  const responseMs = pressMsAt(wpm);
  return {
    wpm,
    responseMs,
    accuracy: 100 - between(TYPISTS, wpm, (group) => group.errors),
    responseStepMs: responseMs * between(TYPISTS, wpm, (group) => group.timeSpread),
    // Half the spread: a mistake costs three presses (wrong key, backspace, right key).
    accuracyStep: between(TYPISTS, wpm, (group) => group.errorSpread) / 2,
  };
}

/** Speeds to measure against, by what the study found people type at. */
export const STANDARD_BENCHMARKS = [
  { id: "starting", label: "Starting out", wpm: 25, note: "The slowest tenth type below 26 wpm" },
  { id: "average", label: "Average", wpm: 50, note: "The average person types 52 wpm" },
  { id: "proficient", label: "Proficient", wpm: 65, note: "Faster than most people" },
  { id: "fast", label: "Fast", wpm: 80, note: "The fastest tenth type above 78 wpm" },
  { id: "expert", label: "Expert", wpm: 100, note: "Well inside the fastest tenth" },
] as const;

export const TARGET_WPM = { min: 20, max: 160, choices: [40, 60, 80, 100] } as const;

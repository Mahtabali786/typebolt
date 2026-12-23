/** Characters in a standard "word" (the typing test's own rule). */
const WORD = 5;

export interface TypingRate {
  wpm: number;
  cpm: number;
  kph: number;
}

/** Speed from an amount typed and the time it took; null until both make sense. */
export function typingRate(
  amount: number,
  unit: "characters" | "words",
  minutes: number,
  seconds: number,
): TypingRate | null {
  const time = minutes + seconds / 60;
  if (![amount, minutes, seconds].every((value) => Number.isFinite(value) && value >= 0))
    return null;
  if (amount === 0 || time === 0) return null;
  const cpm = (unit === "words" ? amount * WORD : amount) / time;
  return { wpm: cpm / WORD, cpm, kph: cpm * 60 };
}

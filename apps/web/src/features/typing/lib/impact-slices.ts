import type { KeyImpact } from "@typinglab/shared";

/** One slice of the speed-lost pie: a key's mistakes or its slow presses, or the rest. */
export interface ImpactSlice {
  id: string;
  /** Null: every key not drawn by itself. */
  key: string | null;
  kind: "wrong" | "slow" | "other";
  wpm: number;
  /** Where it starts and ends round the circle, 0–1 from the top. */
  from: number;
  to: number;
}

/** Slices under this share of the circle can't be seen or pointed at: they join the rest. */
const MIN_SHARE = 0.015;

/**
 * The pie of lost speed: wrong keys first, then slow keys, each costliest first, then the
 * keys beyond `limit` together. The slices are the whole loss, each part of it once.
 */
export function impactSlices(keys: readonly KeyImpact[], limit: number): ImpactSlice[] {
  const total = keys.reduce((sum, key) => sum + key.totalWpm, 0);
  if (total <= 0) return [];
  const parts = keys.slice(0, limit).flatMap((key) => [
    { id: `${key.key}-wrong`, key: key.key, kind: "wrong" as const, wpm: key.wrongWpm },
    { id: `${key.key}-slow`, key: key.key, kind: "slow" as const, wpm: key.slowWpm },
  ]);
  const drawn = parts.filter((part) => part.wpm / total >= MIN_SHARE);
  const of = (kind: "wrong" | "slow") =>
    drawn.filter((part) => part.kind === kind).sort((a, b) => b.wpm - a.wpm);
  const rest = total - drawn.reduce((sum, part) => sum + part.wpm, 0);
  const slices = [
    ...of("wrong"),
    ...of("slow"),
    ...(rest / total > 0.001
      ? [{ id: "other", key: null, kind: "other" as const, wpm: rest }]
      : []),
  ];
  let at = 0;
  return slices.map((slice) => {
    const from = at;
    at += slice.wpm / total;
    return { ...slice, from, to: at };
  });
}

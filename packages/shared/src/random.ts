/**
 * Small deterministic PRNG (mulberry32). Used wherever the server and client
 * must generate identical text from a seed, e.g. replaying or re-scoring a test.
 * Not suitable for anything security related.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks `count` items (with replacement, avoiding immediate repeats when possible). */
export function pickSeeded<T>(items: readonly T[], count: number, seed: number): T[] {
  if (items.length === 0) throw new RangeError("Cannot pick from an empty list");
  const random = createSeededRandom(seed);
  const picked: T[] = [];
  let previousIndex = -1;
  while (picked.length < count) {
    let index = Math.floor(random() * items.length);
    if (index === previousIndex && items.length > 1) index = (index + 1) % items.length;
    picked.push(items[index] as T);
    previousIndex = index;
  }
  return picked;
}

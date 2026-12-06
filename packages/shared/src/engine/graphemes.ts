/**
 * Unicode handling for the engine. A "character" is an extended grapheme cluster — what a
 * reader perceives as one symbol — never a UTF-16 code unit. See docs/TYPING_ENGINE.md §1.
 */

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Canonical composition, so `"é"` and `"é"` compare equal. */
export function normalize(text: string): string {
  return text.normalize("NFC");
}

/** Splits text into grapheme clusters. */
export function graphemes(text: string): string[] {
  return Array.from(segmenter.segment(text), (part) => part.segment);
}

/**
 * True when `typed` is a strict prefix of `target` in code points (compared in NFD), i.e. a
 * character still being built — `"ب"` on the way to `"بِ"`, or `"e"` on the way to `"é"`.
 */
export function isPartialGrapheme(typed: string, target: string): boolean {
  const a = Array.from(typed.normalize("NFD"));
  const b = Array.from(target.normalize("NFD"));
  return a.length < b.length && a.every((codePoint, index) => codePoint === b[index]);
}

const COMBINING_MARK = /\p{M}$/u;

/**
 * Removes the last "unit" a user would expect backspace to remove: the trailing combining
 * mark of a base+mark character (`"بِ"` → `"ب"`), otherwise the whole last character
 * (an emoji ZWJ sequence or a precomposed letter disappears at once).
 */
export function deleteLastUnit(text: string): string {
  const clusters = graphemes(text);
  const last = clusters.pop();
  if (last === undefined) return text;
  const codePoints = Array.from(last);
  if (codePoints.length > 1 && COMBINING_MARK.test(last)) {
    return clusters.join("") + codePoints.slice(0, -1).join("");
  }
  return clusters.join("");
}

/** Splits target text into words on ASCII spaces (other whitespace stays inside words). */
export function splitWords(text: string): string[] {
  return normalize(text)
    .split(" ")
    .filter((word) => word.length > 0);
}

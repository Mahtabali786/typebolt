/**
 * Unicode handling for the engine. A "character" is an extended grapheme cluster — what a
 * reader perceives as one symbol — never a UTF-16 code unit. See docs/TYPING_ENGINE.md §1.
 */

/** Made on first use: creating one takes long enough to notice while a page starts. */
let segmenter: Intl.Segmenter | undefined;

/** Printable ASCII and "\n": every character is its own cluster (unlike "\r\n"). */
const SIMPLE = /^[\x20-\x7e\n]*$/;

/** Canonical composition, so `"é"` and `"é"` compare equal. */
export function normalize(text: string): string {
  return text.normalize("NFC");
}

/** Splits text into grapheme clusters. */
export function graphemes(text: string): string[] {
  if (SIMPLE.test(text)) return text.split("");
  segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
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

const NEWLINE = "\n";

/** A word of target text and what surrounds it. */
export interface WordToken {
  word: string;
  /** What must be typed after this word: Enter when the gap contains a line break, else space. */
  separator: " " | "\n";
  /** Whitespace at the start of this word's line (code indentation); shown, never typed. */
  indent: string;
}

/** Word gaps: ASCII space, tab and line breaks. Other spaces (e.g. NBSP) belong to words. */
const TOKEN = /[^ \t\r\n]+|[ \t\r\n]+/g;
const GAP = /^[ \t\r\n]/;

/**
 * Splits target text into words. A whitespace run containing a line break becomes an Enter
 * separator and everything after its last line break becomes the next word's indent, so
 * code is typed with Enter and indentation is automatic.
 */
export function tokenizeText(text: string): WordToken[] {
  const tokens: WordToken[] = [];
  let indent = "";
  const source = normalize(text).replaceAll("\r\n", NEWLINE).replaceAll("\r", NEWLINE);
  for (const match of source.matchAll(TOKEN)) {
    const part = match[0];
    if (GAP.test(part)) {
      const previous = tokens.at(-1);
      if (!previous) continue; // leading whitespace of the whole text is dropped
      const lineBreak = part.lastIndexOf(NEWLINE);
      if (lineBreak !== -1) previous.separator = NEWLINE;
      indent = lineBreak === -1 ? "" : part.slice(lineBreak + 1);
    } else {
      tokens.push({ word: part, separator: " ", indent });
      indent = "";
    }
  }
  return tokens;
}

/** The words of a text (see `tokenizeText`). */
export function splitWords(text: string): string[] {
  return tokenizeText(text).map((token) => token.word);
}

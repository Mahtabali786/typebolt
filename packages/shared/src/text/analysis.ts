import { graphemes } from "../engine/graphemes.js";
import { WORD_LISTS } from "../content/words.js";
import type { TestSetup } from "./setup.js";

/**
 * Analysis helpers shared by the server (aggregation) and the web app (display). They work
 * on grapheme clusters, the same unit the typing engine scores, so analytics never
 * disagree with a test result.
 */

export const ERROR_KINDS = [
  "substitution",
  "transposition",
  "omission",
  "insertion",
  "capitalization",
  "mixed",
] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

export interface WordErrorAnalysis {
  kind: ErrorKind;
  /** For substitutions: [expected, typed] character pairs. */
  substitutions: [string, string][];
}

/** True when `short` can be obtained from `long` by deleting characters only. */
function isSubsequence(short: readonly string[], long: readonly string[]): boolean {
  let index = 0;
  for (const char of long) if (char === short[index]) index++;
  return index === short.length;
}

/**
 * Classifies how a typed word differs from the expected one:
 * - capitalization: only letter case differs ("the" → "The");
 * - transposition: two neighbouring characters swapped ("the" → "teh");
 * - substitution: same length, some characters replaced ("cat" → "cot"), with the pairs;
 * - omission: characters left out ("their" → "thir"), including words skipped entirely;
 * - insertion: characters added ("the" → "thee");
 * - mixed: anything else.
 */
export function classifyWordError(expected: string, typed: string): WordErrorAnalysis {
  const a = graphemes(expected);
  const b = graphemes(typed);
  if (typed !== expected && typed.toLowerCase() === expected.toLowerCase()) {
    return { kind: "capitalization", substitutions: [] };
  }
  if (a.length === b.length) {
    const diffs = a.flatMap((char, index) => (char === b[index] ? [] : [index]));
    const [first, second] = diffs;
    if (
      diffs.length === 2 &&
      first !== undefined &&
      second === first + 1 &&
      a[first] === b[second] &&
      a[second] === b[first]
    ) {
      return { kind: "transposition", substitutions: [] };
    }
    return {
      kind: "substitution",
      substitutions: diffs.map((index) => [a[index] ?? "", b[index] ?? ""] as [string, string]),
    };
  }
  if (b.length < a.length && isSubsequence(b, a)) return { kind: "omission", substitutions: [] };
  if (b.length > a.length && isSubsequence(a, b)) return { kind: "insertion", substitutions: [] };
  return { kind: "mixed", substitutions: [] };
}

/**
 * Whether lowercase makes this test's text different (and so easier): plain word tests are in
 * small letters already, except in languages that capitalise common words (German nouns).
 */
export function lowercaseChangesText(setup: TestSetup): boolean {
  if (!setup.lowercase || setup.mode === "code") return false;
  if (setup.mode === "paragraph" || setup.mode === "custom" || setup.punctuation) return true;
  return WORD_LISTS[setup.language].some((word) => word !== word.toLowerCase());
}

/**
 * Canonical key of a test's comparable configuration, used for personal records: two
 * results are compared only when every rule that affects difficulty is the same.
 * Custom text is not comparable (returns null).
 */
export function configKeyFor(setup: TestSetup): string | null {
  const length = {
    time: `time:${String(setup.seconds)}`,
    words: `words:${String(setup.wordCount)}`,
    paragraph: `paragraph:${setup.paragraphLength}`,
    code: `code:${setup.codeLanguage}`,
    custom: null,
  }[setup.mode];
  if (length === null) return null;
  const generated = setup.mode === "time" || setup.mode === "words";
  const parts = [length, setup.mode === "code" ? "-" : setup.language];
  if (generated) {
    parts.push(
      setup.wordSet,
      setup.wordSet === "common" && setup.language === "en" ? setup.difficulty : "-",
    );
    parts.push(
      `p${Number(setup.punctuation)}n${Number(setup.numbers)}c${Number(setup.capitalization)}`,
    );
  }
  parts.push(setup.challenge, `s${Number(setup.stopOnError)}`);
  // Only when on, so records set before the option existed keep their key.
  if (lowercaseChangesText(setup)) parts.push("lower");
  return parts.join(":");
}

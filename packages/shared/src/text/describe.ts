import { LANGUAGES } from "../constants/typing.js";
import type { TestSetup } from "./setup.js";

const WORD_SET_NAME = {
  common: "Random words",
  long: "Long words",
  alternating: "Alternating hands",
  numpad: "Numeric keypad",
} as const;
const CHALLENGE_NAME = {
  standard: "",
  "no-backspace": "No backspace",
  blind: "Blind",
  memory: "Memory",
  reverse: "Reverse",
} as const;

/** "English · Time 30 · Random words · Punctuation · Blind". */
export function describeSetup(setup: TestSetup): string {
  const parts: string[] = [];
  if (setup.mode !== "code" && setup.mode !== "custom" && setup.wordSet !== "numpad")
    parts.push(LANGUAGES[setup.language].name);
  switch (setup.mode) {
    case "time":
      parts.push(`Time ${String(setup.seconds)}`);
      break;
    case "words":
      parts.push(`${String(setup.wordCount)} words`);
      break;
    case "paragraph":
      parts.push(`Paragraph · ${setup.paragraphLength}`);
      break;
    case "code":
      parts.push(`Code · ${setup.codeLanguage}`);
      break;
    case "custom":
      parts.push("Custom text");
      break;
  }
  if (setup.mode === "time" || setup.mode === "words") {
    parts.push(WORD_SET_NAME[setup.wordSet]);
    if (setup.wordSet === "common" && setup.language === "en" && setup.difficulty !== "easy")
      parts.push(setup.difficulty);
    if (setup.punctuation) parts.push("punctuation");
    if (setup.numbers) parts.push("numbers");
    if (setup.capitalization) parts.push("capitals");
  }
  if (setup.lowercase) parts.push("lowercase");
  if (setup.challenge !== "standard") parts.push(CHALLENGE_NAME[setup.challenge]);
  if (setup.stopOnError) parts.push("stop on error");
  return parts.join(" · ");
}

import type { ExamCheck } from "@typinglab/shared";

/** Formats one criterion's requirement and achieved value for the report table. */
export function formatCheck(check: ExamCheck): { required: string; actual: string } {
  switch (check.unit) {
    case "wpm":
      return {
        required: `≥ ${String(check.required)} wpm`,
        actual: `${check.actual.toFixed(1)} wpm`,
      };
    case "%":
      return { required: `≥ ${String(check.required)}%`, actual: `${check.actual.toFixed(1)}%` };
    case "errors":
      return { required: `≤ ${String(check.required)}`, actual: String(check.actual) };
    case "completed":
      return {
        required: "Whole passage",
        actual: check.actual === 1 ? "Completed" : "Not completed",
      };
  }
}

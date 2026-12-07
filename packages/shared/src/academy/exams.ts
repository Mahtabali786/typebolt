import { z } from "zod";

/**
 * Examination pass criteria and judging. The criteria are copied onto each exam attempt
 * when it is issued, so editing a template never changes an earlier verdict.
 */

export const EXAM_SPEED_BASES = ["NET", "GROSS"] as const;
export const EXAM_ERROR_MODES = ["UNCORRECTED", "KEYSTROKES"] as const;

export const examCriteriaSchema = z.object({
  durationSeconds: z.number().int().min(30).max(3600),
  minWpm: z.number().min(0).max(300).nullable(),
  speedBasis: z.enum(EXAM_SPEED_BASES),
  minAccuracy: z.number().min(0).max(100).nullable(),
  maxErrors: z.number().int().min(0).nullable(),
  errorMode: z.enum(EXAM_ERROR_MODES),
  requireCompletion: z.boolean(),
});
export type ExamCriteria = z.infer<typeof examCriteriaSchema>;

export const EXAM_CRITERIA = ["speed", "accuracy", "errors", "completion"] as const;

export const examCheckSchema = z.object({
  criterion: z.enum(EXAM_CRITERIA),
  label: z.string(),
  /** The requirement and the achieved value, in the criterion's unit. */
  required: z.number(),
  actual: z.number(),
  unit: z.enum(["wpm", "%", "errors", "completed"]),
  passed: z.boolean(),
});
export type ExamCheck = z.infer<typeof examCheckSchema>;

export interface ExamPerformance {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  /** Every wrong keystroke. */
  errors: number;
  incorrectChars: number;
  extraChars: number;
  missedChars: number;
  /** The whole passage was typed before the time limit. */
  completed: boolean;
}

/** Errors as the exam counts them. */
export function examErrors(
  criteria: Pick<ExamCriteria, "errorMode">,
  result: ExamPerformance,
): number {
  return criteria.errorMode === "KEYSTROKES"
    ? result.errors
    : result.incorrectChars + result.extraChars + result.missedChars;
}

/**
 * Checks each configured criterion. An exam passes when every check passes; a result
 * flagged by the integrity checks never passes (the caller enforces that).
 */
export function judgeExam(
  criteria: ExamCriteria,
  result: ExamPerformance,
): { passed: boolean; checks: ExamCheck[] } {
  const checks: ExamCheck[] = [];
  if (criteria.minWpm !== null) {
    const speed = criteria.speedBasis === "NET" ? result.wpm : result.rawWpm;
    checks.push({
      criterion: "speed",
      label: criteria.speedBasis === "NET" ? "Net speed" : "Gross speed",
      required: criteria.minWpm,
      actual: Math.round(speed * 10) / 10,
      unit: "wpm",
      passed: speed >= criteria.minWpm,
    });
  }
  if (criteria.minAccuracy !== null) {
    checks.push({
      criterion: "accuracy",
      label: "Accuracy",
      required: criteria.minAccuracy,
      actual: Math.round(result.accuracy * 10) / 10,
      unit: "%",
      passed: result.accuracy >= criteria.minAccuracy,
    });
  }
  if (criteria.maxErrors !== null) {
    const errors = examErrors(criteria, result);
    checks.push({
      criterion: "errors",
      label:
        criteria.errorMode === "KEYSTROKES"
          ? "Wrong keystrokes (at most)"
          : "Uncorrected errors (at most)",
      required: criteria.maxErrors,
      actual: errors,
      unit: "errors",
      passed: errors <= criteria.maxErrors,
    });
  }
  if (criteria.requireCompletion) {
    checks.push({
      criterion: "completion",
      label: "Passage completed in time",
      required: 1,
      actual: result.completed ? 1 : 0,
      unit: "completed",
      passed: result.completed,
    });
  }
  return { passed: checks.length > 0 && checks.every((check) => check.passed), checks };
}

-- Range checks for practice targets and coach usage (see docs/DATABASE.md §13).
ALTER TABLE "exercise_attempts" ADD CONSTRAINT "exercise_attempts_targets" CHECK (
  ("target_accuracy" IS NULL OR "target_accuracy" BETWEEN 0 AND 100) AND
  ("target_wpm" IS NULL OR "target_wpm" >= 0) AND
  "difficulty_level" BETWEEN 1 AND 5
);
ALTER TABLE "coach_reports" ADD CONSTRAINT "coach_reports_usage" CHECK (
  ("input_tokens" IS NULL OR "input_tokens" >= 0) AND
  ("output_tokens" IS NULL OR "output_tokens" >= 0) AND
  ("source" = 'RULES' OR "provider" IS NOT NULL)
);

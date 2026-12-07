import { createHash } from "node:crypto";

import type {
  AnalyticsErrors,
  CoachSummary,
  PerformanceProfile,
  PracticeProgress,
} from "@typinglab/shared";

/**
 * Builds the coach's input from verified statistics. Privacy rules (docs/PRACTICE.md):
 * aggregates and single keys only — never the user's identity, ids, dates, typed text or
 * words, since a mistyped word may come from the user's own private custom text.
 */
export function buildCoachSummary(input: {
  profile: PerformanceProfile;
  trend: CoachSummary["trend"];
  errors: Pick<AnalyticsErrors, "kinds" | "substitutions">;
  practice: PracticeProgress["modes"];
}): CoachSummary {
  const { profile } = input;
  return {
    tests: profile.tests,
    averages: profile.baseline,
    trend: input.trend,
    findings: profile.findings.map((finding) => ({
      kind: finding.kind,
      severity: finding.severity,
      mode: finding.mode,
      // The difficult-words detail names words; send only how many there are.
      detail:
        finding.kind === "difficult-words"
          ? `${String(profile.difficultWords.length)} words were mistyped more than once.`
          : finding.detail,
    })),
    weakKeys: profile.weakKeys,
    weakCombinations: profile.weakCombinations,
    commonSubstitutions: input.errors.substitutions.slice(0, 6),
    errorKinds: input.errors.kinds,
    practice: input.practice.map((mode) => ({
      mode: mode.mode,
      sessions: mode.sessions,
      passRate: mode.sessions === 0 ? null : Math.round((mode.passed / mode.sessions) * 100),
      level: mode.nextLevel,
    })),
  };
}

/** Identifies a summary, so advice is only regenerated when the data behind it changed. */
export function summaryHash(summary: CoachSummary): string {
  return createHash("sha256").update(JSON.stringify(summary)).digest("hex");
}

import { coachAdviceSchema, type CoachSummary } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { rulesAdvice } from "./coach.rules.js";
import { buildCoachSummary } from "./coach.summary.js";

const empty: CoachSummary = {
  tests: 0,
  averages: { wpm: null, accuracy: null, consistency: null },
  trend: { direction: "insufficient-data", wpmPerWeek: null },
  findings: [],
  weakKeys: [],
  weakCombinations: [],
  commonSubstitutions: [],
  errorKinds: [],
  practice: [],
};

describe("rules coach", () => {
  it("gives valid advice without any data", () => {
    const advice = coachAdviceSchema.parse(rulesAdvice(empty));
    expect(advice.assessment).toMatch(/enough data/);
  });

  it("targets the findings in order of importance", () => {
    const advice = rulesAdvice({
      ...empty,
      tests: 12,
      averages: { wpm: 62, accuracy: 93.1, consistency: 80 },
      trend: { direction: "improving", wpmPerWeek: 1.4 },
      findings: [
        {
          kind: "low-accuracy",
          severity: "medium",
          mode: "accuracy",
          detail: "Recent tests average 93.1% accuracy.",
        },
        { kind: "weak-keys", severity: "low", mode: "weak-keys", detail: "Most missed: q (80%)." },
      ],
    });
    expect(coachAdviceSchema.safeParse(advice).success).toBe(true);
    expect(advice.assessment).toContain("62 wpm");
    expect(advice.exercises.map((exercise) => exercise.mode)).toEqual(["accuracy", "weak-keys"]);
    expect(advice.plan[0]?.mode).toBe("accuracy");
  });
});

describe("coach summary", () => {
  it("replaces named words with a count", () => {
    const summary = buildCoachSummary({
      profile: {
        tests: 5,
        baseline: { wpm: 50, accuracy: 95, consistency: 80 },
        weakKeys: [],
        weakCombinations: [],
        difficultWords: ["secretproject", "another"],
        findings: [
          {
            kind: "difficult-words",
            severity: "low",
            mode: "difficult-words",
            title: "Some words keep catching you",
            detail: "You've mistyped secretproject, another more than once.",
            keys: [],
          },
        ],
        recommendedModes: ["difficult-words"],
      },
      trend: { direction: "steady", wpmPerWeek: 0 },
      errors: { kinds: [], substitutions: [] },
      practice: [],
    });
    expect(JSON.stringify(summary)).not.toContain("secretproject");
    expect(summary.findings[0]?.detail).toBe("2 words were mistyped more than once.");
  });
});

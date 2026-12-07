import type { AdminChallenge } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { challengeBody, describeChallenge, emptyChallenge } from "./challenges";

const stored: AdminChallenge = {
  id: "00000000-0000-0000-0000-000000000001",
  period: "DAILY",
  startsOn: "2027-01-04",
  title: "Words",
  description: "Fifty words.",
  languageCode: "en",
  setup: { mode: "words", wordCount: 50, language: "en" },
  criteria: { minWpm: 45, minAccuracy: 96 },
  xpReward: 75,
  attempts: 0,
  passed: 0,
};

describe("challenge form", () => {
  it("round-trips a stored challenge into an edit body", () => {
    const form = emptyChallenge(stored);
    expect(form).toMatchObject({ mode: "words", length: "50", minWpm: "45" });
    expect(challengeBody(form, stored.id)).toEqual({
      id: stored.id,
      body: {
        title: "Words",
        description: "Fifty words.",
        languageCode: "en",
        setup: { mode: "words", language: "en", wordCount: 50 },
        criteria: { minWpm: 45, minAccuracy: 96 },
        xpReward: 75,
      },
    });
  });

  it("creates with period and date, and describes challenges", () => {
    const body = challengeBody({ ...emptyChallenge(), startsOn: "2027-02-01" }, null);
    expect(body.body).toMatchObject({
      period: "DAILY",
      startsOn: "2027-02-01",
      setup: { seconds: 60 },
    });
    expect(describeChallenge(stored)).toBe("Words 50 · en · 45 wpm at 96%");
  });
});

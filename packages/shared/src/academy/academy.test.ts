import { describe, expect, it } from "vitest";

import { examInputSchema, lessonPatchSchema, wordSetPatchSchema } from "../contracts/content.js";
import { ENGLISH_DIFFICULT, ENGLISH_LONG } from "../content/english-extra.js";
import { WORD_LISTS } from "../content/words.js";
import { buildTest } from "../text/build.js";
import { buildExerciseSetup, lessonExerciseConfigSchema } from "./exercises.js";
import { judgeExam, type ExamCriteria, type ExamPerformance } from "./exams.js";

const config = (raw: unknown) => lessonExerciseConfigSchema.parse(raw);

describe("buildExerciseSetup", () => {
  it("builds key drills from only the allowed keys", () => {
    const setup = buildExerciseSetup(
      config({ source: "keys", keys: "asdfjkl;", wordCount: 40 }),
      { language: "en" },
      7,
    );
    expect(setup.mode).toBe("custom");
    expect(setup.customText.split(" ")).toHaveLength(40);
    expect(setup.customText).toMatch(/^[asdfjkl; ]+$/);
  });

  it("mixes in real words when the keys allow them", () => {
    const text = buildExerciseSetup(
      config({ source: "keys", keys: "asdfghjkl", wordCount: 60 }),
      { language: "en" },
      3,
    ).customText;
    const dictionary = new Set([...WORD_LISTS.en, ...ENGLISH_DIFFICULT, ...ENGLISH_LONG]);
    expect(text.split(" ").filter((word) => dictionary.has(word)).length).toBeGreaterThan(15);
  });

  it("is deterministic for a seed", () => {
    const exercise = config({ source: "words", wordCount: 20, punctuation: true });
    const a = buildExerciseSetup(exercise, { language: "en" }, 11);
    const b = buildExerciseSetup(exercise, { language: "en" }, 11);
    const c = buildExerciseSetup(exercise, { language: "en" }, 12);
    expect(a.customText).toBe(b.customText);
    expect(a.customText).not.toBe(c.customText);
  });

  it("draws words from the referenced word set", () => {
    const text = buildExerciseSetup(
      config({ source: "words", wordCount: 10 }),
      { language: "en", words: ["alpha", "beta"] },
      1,
    ).customText;
    expect(text.split(" ").every((word) => word === "alpha" || word === "beta")).toBe(true);
  });

  it("types passages, keeping line breaks, under the exercise rules", () => {
    const setup = buildExerciseSetup(
      config({ source: "passage", noBackspace: true, timeLimitSeconds: 60 }),
      { language: "en", passage: "const a = 1;\nconst b = 2;" },
      1,
    );
    expect(setup).toMatchObject({ challenge: "no-backspace", timeLimitSeconds: 60 });
    const built = buildTest(setup, 1);
    expect(built.engine).toMatchObject({ mode: "time", durationMs: 60_000, allowBackspace: false });
    expect(built.display.layout).toBe("code");
  });

  it("fails clearly when a passage is missing", () => {
    expect(() => buildExerciseSetup(config({ source: "passage" }), { language: "en" }, 1)).toThrow(
      /no passage/,
    );
  });

  it("uses built-in generators for setup exercises", () => {
    const setup = buildExerciseSetup(
      config({ source: "setup", setup: { mode: "words", wordSet: "numpad", wordCount: 20 } }),
      { language: "en" },
      1,
    );
    expect(setup).toMatchObject({ mode: "words", wordSet: "numpad", timeLimitSeconds: 0 });
    expect(buildTest(setup, 1).display.layout).toBe("numpad");
  });

  it("rejects unknown sources", () => {
    expect(lessonExerciseConfigSchema.safeParse({ source: "magic" }).success).toBe(false);
  });
});

describe("judgeExam", () => {
  const criteria: ExamCriteria = {
    durationSeconds: 300,
    minWpm: 40,
    speedBasis: "NET",
    minAccuracy: 95,
    maxErrors: 5,
    errorMode: "UNCORRECTED",
    requireCompletion: false,
  };
  const result: ExamPerformance = {
    wpm: 42,
    rawWpm: 45,
    accuracy: 96.4,
    errors: 9,
    incorrectChars: 3,
    extraChars: 1,
    missedChars: 0,
    completed: false,
  };

  it("passes when every criterion is met", () => {
    const verdict = judgeExam(criteria, result);
    expect(verdict.passed).toBe(true);
    expect(verdict.checks.map((check) => check.criterion)).toEqual(["speed", "accuracy", "errors"]);
    expect(verdict.checks[2]).toMatchObject({ required: 5, actual: 4, passed: true });
  });

  it("fails on any unmet criterion", () => {
    expect(judgeExam({ ...criteria, minWpm: 43 }, result).passed).toBe(false);
    expect(judgeExam({ ...criteria, errorMode: "KEYSTROKES" }, result).passed).toBe(false);
    expect(judgeExam({ ...criteria, requireCompletion: true }, result).passed).toBe(false);
  });

  it("can judge gross speed", () => {
    const verdict = judgeExam({ ...criteria, minWpm: 44, speedBasis: "GROSS" }, result);
    expect(verdict.checks[0]).toMatchObject({ label: "Gross speed", actual: 45, passed: true });
  });

  it("never passes without criteria", () => {
    const none = { ...criteria, minWpm: null, minAccuracy: null, maxErrors: null };
    expect(judgeExam(none, result)).toEqual({ passed: false, checks: [] });
  });
});

describe("content contracts", () => {
  it("requires exactly one passage source and a criterion for exams", () => {
    const exam = {
      slug: "clerk",
      title: "Clerk",
      description: "Typing test",
      languageCode: "en",
      durationSeconds: 600,
      passageKind: "PARAGRAPH",
      minWpm: 30,
    };
    expect(examInputSchema.safeParse(exam).success).toBe(true);
    expect(examInputSchema.safeParse({ ...exam, passageKind: null }).success).toBe(false);
    expect(examInputSchema.safeParse({ ...exam, minWpm: null }).success).toBe(false);
  });

  it("keeps omitted fields out of patches", () => {
    expect(wordSetPatchSchema.parse({ name: "Common" })).toEqual({ name: "Common" });
    expect(lessonPatchSchema.parse({ title: "Home row" })).toEqual({ title: "Home row" });
  });
});

import { LANGUAGE_CODES } from "@typinglab/shared";
import { beforeAll, describe, expect, it } from "vitest";

import { lessonOf, lessonsFor, loadLessons } from "./lessons";

describe("typing lessons", () => {
  beforeAll(loadLessons);

  it("has lessons in every typing language", () => {
    expect(lessonsFor("en")).toHaveLength(15);
    for (const language of LANGUAGE_CODES) {
      const lessons = lessonsFor(language);
      expect(lessons.length, language).toBeGreaterThanOrEqual(5);
      for (const lesson of lessons)
        expect(lesson.text.trim().length, lesson.id).toBeGreaterThan(40);
    }
  });

  it("gives every lesson its own id and text", () => {
    const all = LANGUAGE_CODES.flatMap((language) => lessonsFor(language));
    expect(new Set(all.map((lesson) => lesson.id)).size).toBe(all.length);
    expect(new Set(all.map((lesson) => lesson.text)).size).toBe(all.length);
  });

  it("finds a lesson and its language from its text", () => {
    const [french] = lessonsFor("fr");
    expect(lessonOf(french?.text ?? "")).toMatchObject({ id: "fr-1", language: "fr" });
    expect(lessonOf("my own words")).toBeUndefined();
  });
});

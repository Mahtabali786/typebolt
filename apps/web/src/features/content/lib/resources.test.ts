import { describe, expect, it } from "vitest";

import { FormError, resourceById, toFormValues, toPayload } from "./resources";

describe("content forms", () => {
  const lessons = resourceById("lessons");

  it("round-trips an item through form values", () => {
    const item = {
      courseId: "c",
      slug: "home-row",
      title: "Home row",
      description: null,
      unit: 1,
      position: 2,
      kind: "LESSON",
      instructions: "Type.",
      tips: ["One", "Two"],
      newKeys: [],
      focusKeys: ["a"],
      targetWpm: null,
      targetAccuracy: 92,
      timeLimitSeconds: null,
      isPublished: true,
      exercises: [
        { id: "e", title: "T", position: 1, isActive: true, config: { source: "text", text: "x" } },
      ],
    };
    const values = toFormValues(lessons, item);
    expect(values.tips).toBe("One\nTwo");
    const body = toPayload(lessons, values, "update");
    expect(body).toMatchObject({
      tips: ["One", "Two"],
      description: null,
      targetWpm: null,
      position: 2,
    });
    expect(body.exercises).toEqual([
      { id: "e", title: "T", config: { source: "text", text: "x" } },
    ]);
  });

  it("reports syntax errors against the field", () => {
    const values = toFormValues(lessons, lessons.blank);
    expect(() => toPayload(lessons, { ...values, exercises: "[" }, "create")).toThrow(FormError);
    expect(() => toPayload(lessons, { ...values, unit: "one" }, "create")).toThrow(/number/);
  });

  it("never sends natural keys on update", () => {
    const languages = resourceById("languages");
    const values = toFormValues(languages, { code: "en", name: "English", nativeName: "English" });
    expect(toPayload(languages, values, "update")).not.toHaveProperty("code");
    expect(toPayload(languages, values, "create")).toHaveProperty("code", "en");
  });
});

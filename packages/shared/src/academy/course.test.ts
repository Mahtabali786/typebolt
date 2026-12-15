import { describe, expect, it } from "vitest";

import { buildTest } from "../text/build.js";
import {
  COURSE_LESSONS,
  COURSE_LEVELS,
  courseLesson,
  lessonFocus,
  stageTargets,
  type CourseLesson,
} from "./course.js";
import {
  addToTally,
  courseMilestones,
  currentLevel,
  fingerScores,
  improvement,
  weakKeys,
  type CourseRun,
} from "./course-progress.js";
import {
  anchorKey,
  courseStageText,
  guidedSteps,
  stageText,
  wordsFromKeys,
} from "./course-text.js";
import { buildExerciseSetup, lessonExerciseConfigSchema } from "./exercises.js";
import {
  FINGERS,
  fingerFor,
  fingerLabel,
  HOME_KEY,
  HOME_ROW,
  keysOfFinger,
  type Finger,
} from "./fingers.js";

function lessonOf(slug: string): CourseLesson {
  const lesson = courseLesson(slug);
  if (!lesson) throw new Error(`No lesson ${slug}`);
  return lesson;
}

describe("finger mapping", () => {
  // The standard touch-typing chart, finger by finger.
  const CHART: Record<Exclude<Finger, "thumb">, string> = {
    "left-pinky": "`1qaz",
    "left-ring": "2wsx",
    "left-middle": "3edc",
    "left-index": "45rtfgvb",
    "right-index": "67yuhjnm",
    "right-middle": "8ik,",
    "right-ring": "9ol.",
    "right-pinky": "0-=p[]\\;'/",
  };

  it("assigns every key to the right finger", () => {
    for (const [finger, keys] of Object.entries(CHART)) {
      for (const key of keys) expect(fingerFor(key)?.finger, key).toBe(finger);
      expect([...keysOfFinger(finger as Finger)].sort()).toEqual(Array.from(keys).sort());
    }
  });

  it("covers the whole keyboard exactly once", () => {
    const all = Object.values(CHART).join("");
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBe(47);
  });

  it("puts each finger's home on the home row", () => {
    expect(FINGERS.map((finger) => HOME_KEY[finger]).join("")).toBe(HOME_ROW);
    for (const key of HOME_ROW) {
      const located = fingerFor(key);
      expect(located?.row).toBe(2);
      expect(located?.home).toBe(true);
    }
    expect(fingerFor("g")?.home).toBe(false);
    expect(fingerFor("e")?.home).toBe(false);
  });

  it("uses the thumb for space", () => {
    expect(fingerFor(" ")).toMatchObject({ finger: "thumb", hand: null, shift: false });
  });

  it("holds the opposite Shift for capitals and shifted symbols", () => {
    expect(fingerFor("F")).toMatchObject({
      key: "f",
      finger: "left-index",
      shift: true,
      shiftSide: "right",
    });
    expect(fingerFor("J")).toMatchObject({ finger: "right-index", shiftSide: "left" });
    expect(fingerFor("!")).toMatchObject({ key: "1", finger: "left-pinky", shiftSide: "right" });
    expect(fingerFor("?")).toMatchObject({ key: "/", finger: "right-pinky", shiftSide: "left" });
    expect(fingerFor(":")).toMatchObject({ key: ";", finger: "right-pinky", shift: true });
    expect(fingerFor("f")?.shiftSide).toBeNull();
  });

  it("knows nothing of characters off the keyboard", () => {
    expect(fingerFor("é")).toBeNull();
    expect(fingerFor("\n")).toBeNull();
  });

  it("names fingers", () => {
    expect(fingerLabel("left-index")).toBe("left index finger");
    expect(fingerLabel("right-pinky")).toBe("right pinky");
    expect(fingerLabel("thumb")).toBe("thumb");
  });
});

describe("course structure", () => {
  it("has six levels in order with unique lesson slugs", () => {
    expect(COURSE_LEVELS.map((level) => level.level)).toEqual([1, 2, 3, 4, 5, 6]);
    const slugs = COURSE_LESSONS.map((lesson) => lesson.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const level of COURSE_LEVELS) {
      expect(level.lessons.length).toBeGreaterThan(0);
      for (const lesson of level.lessons) expect(lesson.level).toBe(level.level);
    }
  });

  it("introduces the rows in order: home, upper, bottom", () => {
    const introducedAt = (key: string) =>
      COURSE_LESSONS.find((lesson) => lesson.keys.includes(key))?.level;
    for (const key of "asdfjkl;") expect(introducedAt(key)).toBe(1);
    for (const key of "qwertyuiop") expect(introducedAt(key)).toBe(3);
    for (const key of "zxcvbnm") expect(introducedAt(key)).toBe(4);
    for (const key of "1234567890") expect(introducedAt(key)).toBe(5);
  });

  it("only uses keys a lesson has taught", () => {
    let taught = new Set<string>();
    for (const lesson of COURSE_LESSONS) {
      for (const key of lesson.newKeys.replace(/\s/g, "")) {
        expect(lesson.keys.includes(key), `${lesson.slug} teaches ${key}`).toBe(true);
      }
      // One-hand lessons drill a subset on purpose.
      if (lesson.slug === "left-hand" || lesson.slug === "right-hand") continue;
      // Keys never go away again.
      for (const key of taught)
        expect(lesson.keys.includes(key), `${lesson.slug} ${key}`).toBe(true);
      taught = new Set([...taught, ...Array.from(lesson.keys)]);
    }
  });

  it("gives every lesson practice and sensible targets that ramp up", () => {
    let lastWpm = 0;
    for (const lesson of COURSE_LESSONS) {
      expect(lesson.practice.length, lesson.slug).toBeGreaterThan(0);
      expect(lesson.intro.length).toBeGreaterThan(0);
      expect(lesson.targetAccuracy).toBeGreaterThanOrEqual(80);
      expect(lesson.targetAccuracy).toBeLessThanOrEqual(96);
      if (lesson.targetWpm !== null) lastWpm = Math.max(lastWpm, lesson.targetWpm);
    }
    expect(courseLesson("welcome")?.targetWpm).toBeNull();
    expect(lastWpm).toBeGreaterThanOrEqual(30);
    expect(
      stageTargets(lessonOf("wpm-growth"), {
        kind: "words",
        title: "",
        count: 1,
        targetWpm: 28,
      }).wpm,
    ).toBe(28);
  });
});

describe("guided steps", () => {
  it("shows a new key alone, doubled, then reaching from its anchor", () => {
    const lesson = lessonOf("e-and-i");
    const steps = guidedSteps(lesson);
    expect(steps.slice(0, 5)).toEqual(["e", "ee", "e e e", "ed", "ded"]);
    expect(steps).toContain("kik");
    expect(steps.at(-1)).toBe("e i i e");
  });

  it("anchors home keys on their mirror", () => {
    const allowed = new Set("asdfghjkl;");
    expect(anchorKey("f", allowed)).toBe("j");
    expect(anchorKey("j", allowed)).toBe("f");
    expect(anchorKey("g", allowed)).toBe("f");
    expect(anchorKey("e", new Set("asdfjkl;e"))).toBe("d");
    expect(anchorKey("e", new Set("e"))).toBeNull();
  });

  it("keeps every lesson's guided steps short and within its keys", () => {
    for (const lesson of COURSE_LESSONS) {
      const steps = guidedSteps(lesson);
      expect(steps.length, lesson.slug).toBeGreaterThan(0);
      expect(steps.length, lesson.slug).toBeLessThanOrEqual(20);
      for (const step of steps) {
        expect(step.length).toBeLessThanOrEqual(30);
        if (lesson.level <= 4) {
          for (const char of step) {
            expect(
              char === " " || lesson.keys.includes(char.toLowerCase()),
              `${lesson.slug}: ${char}`,
            ).toBe(true);
          }
        }
      }
    }
  });
});

describe("practice text", () => {
  it("uses only the lesson's keys up to the bottom row", () => {
    for (const lesson of COURSE_LESSONS.filter((item) => item.level <= 4)) {
      lesson.practice.forEach((_, stage) => {
        for (const seed of [1, 2, 3]) {
          const text = stageText(lesson, stage, seed);
          expect(text.length, `${lesson.slug}#${String(stage)}`).toBeGreaterThan(0);
          for (const char of text) {
            expect(char === " " || lesson.keys.includes(char), `${lesson.slug}: "${char}"`).toBe(
              true,
            );
          }
        }
      });
    }
  });

  it("leans on the lesson's new keys", () => {
    const lesson = lessonOf("r-and-u");
    const text = stageText(lesson, 0, 9);
    expect(text).toMatch(/^[ru ]+$/);
    const words = stageText(lesson, 3, 9).split(" ");
    expect(words.filter((word) => /[ru]/.test(word)).length).toBeGreaterThan(words.length / 2);
  });

  it("progresses from keys to combinations, patterns and words", () => {
    const lesson = lessonOf("e-and-i");
    expect(lesson.practice.map((stage) => stage.kind)).toEqual([
      "keys",
      "combos",
      "patterns",
      "words",
    ]);
    expect(
      stageText(lesson, 2, 4)
        .split(" ")
        .every((token) => /[ei]/.test(token)),
    ).toBe(true);
    expect(stageText(lesson, 2, 4)).toMatch(/[dk]/);
  });

  it("uses real words once there are enough of them", () => {
    expect(wordsFromKeys("asdfghjkl;").length).toBeGreaterThan(20);
    const text = stageText(lessonOf("home-row-words"), 0, 5);
    const known = new Set(wordsFromKeys("asdfghjkl;"));
    expect(text.split(" ").every((word) => known.has(word))).toBe(true);
  });

  it("adds capitals, numbers and punctuation where the stage asks", () => {
    const shift = lessonOf("shift-and-capitals");
    expect(stageText(shift, 1, 3)).toMatch(/^[A-Z]/);
    const numbers = lessonOf("numbers-right");
    expect(stageText(numbers, 2, 3)).toMatch(/\d/);
    expect(stageText(lessonOf("numbers-left"), 0, 3)).toMatch(/^[1-5 ]+$/);
  });

  it("is deterministic per seed and differs between seeds", () => {
    const lesson = lessonOf("t-and-y");
    expect(stageText(lesson, 3, 42)).toBe(stageText(lesson, 3, 42));
    expect(stageText(lesson, 3, 42)).not.toBe(stageText(lesson, 3, 43));
    expect(courseStageText("t-and-y", 3, 42)).toBe(stageText(lesson, 3, 42));
  });

  it("rejects unknown lessons and stages", () => {
    expect(() => courseStageText("nope", 0, 1)).toThrow();
    expect(() => courseStageText("welcome", 9, 1)).toThrow(RangeError);
  });

  it("builds a playable exercise from a course config", () => {
    for (const lesson of COURSE_LESSONS) {
      lesson.practice.forEach((stage, index) => {
        const config = lessonExerciseConfigSchema.parse({
          source: "course",
          lesson: lesson.slug,
          stage: index,
          stopOnError: stage.stopOnError ?? false,
          timeLimitSeconds: stage.timeLimitSeconds ?? 0,
        });
        const setup = buildExerciseSetup(config, { language: "en" }, 17);
        expect(setup.mode).toBe("custom");
        expect(setup.customText.length).toBeGreaterThan(0);
        expect(() => buildTest(setup, 17)).not.toThrow();
      });
    }
  });

  it("focuses on the right keys", () => {
    expect(lessonFocus(lessonOf("g-and-h"))).toBe("gh");
    expect(lessonFocus(lessonOf("welcome"))).toBe("fj");
    expect(lessonFocus(lessonOf("rhythm")).length).toBeGreaterThan(20);
  });
});

describe("course progress", () => {
  const run = (patch: Partial<CourseRun>): CourseRun => ({
    lesson: "welcome",
    stage: 0,
    wpm: 10,
    accuracy: 90,
    passed: true,
    at: "2026-12-01T00:00:00.000Z",
    ...patch,
  });

  it("tallies keys case-insensitively and ranks weak keys and fingers", () => {
    let tally = addToTally({}, { f: { presses: 10, errors: 1 }, " ": { presses: 9, errors: 3 } });
    tally = addToTally(tally, {
      F: { presses: 2, errors: 1 },
      e: { presses: 8, errors: 4 },
      q: { presses: 2, errors: 2 },
    });
    expect(tally.f).toEqual({ presses: 12, errors: 2 });
    expect(tally[" "]).toBeUndefined();
    const weak = weakKeys(tally);
    expect(weak.map((key) => key.key)).toEqual(["e", "f"]);
    expect(weak[0]?.finger).toBe("left-middle");
    expect(fingerScores(tally)[0]?.finger).toBe("left-pinky");
  });

  it("compares early and recent runs", () => {
    const runs = Array.from({ length: 10 }, (_, index) =>
      run({ wpm: 10 + index, at: `2026-12-${String(index + 1).padStart(2, "0")}T00:00:00.000Z` }),
    );
    const change = improvement(runs);
    expect(change.firstWpm).toBe(12);
    expect(change.latestWpm).toBe(17);
    expect(change.bestWpm).toBe(19);
    expect(improvement(runs.slice(0, 3)).latestWpm).toBeNull();
  });

  it("awards milestones and finds the current level", () => {
    const none = courseMilestones(new Set(), []);
    expect(none.every((milestone) => !milestone.achieved)).toBe(true);
    const level1 = new Set(COURSE_LEVELS[0]?.lessons.map((lesson) => lesson.slug));
    expect(currentLevel(new Set())).toBe(1);
    expect(currentLevel(level1)).toBe(2);
    const some = courseMilestones(level1, [run({ accuracy: 100, wpm: 21 })]);
    const achieved = some.filter((item) => item.achieved).map((item) => item.id);
    expect(achieved).toEqual(["first-lesson", "flawless", "wpm-20"]);
    const all = new Set(COURSE_LESSONS.map((lesson) => lesson.slug));
    expect(courseMilestones(all, []).find((item) => item.id === "graduate")?.achieved).toBe(true);
  });
});

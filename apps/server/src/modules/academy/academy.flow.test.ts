import { randomUUID } from "node:crypto";

import {
  adminCourseSchema,
  adminExamSchema,
  adminLessonSchema,
  adminPassageSchema,
  buildTest,
  courseDetailSchema,
  courseJournalSchema,
  courseSummarySchema,
  examDetailSchema,
  examReportSchema,
  examSessionSchema,
  lessonDetailSchema,
  lessonSessionSchema,
  submittedTestSchema,
  TypingEngine,
  type EngineEvent,
  type TestSetup,
} from "@typinglab/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../app.js";
import { prisma } from "../../services/database.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";

let server: TestServer;
let admin: TestClient;
let student: TestClient;
const run = randomUUID().slice(0, 8);
const emails = [`academy_admin_${run}@example.test`, `academy_student_${run}@example.test`];
const password = "correct horse battery";

/** Checks the status and returns the validated `data` of a response. */
async function read<T extends z.ZodType>(
  response: Response,
  schema: T,
  status = 200,
): Promise<z.output<T>> {
  expect(response.status).toBe(status);
  const body = z.object({ data: z.unknown() }).parse(await response.json());
  return schema.parse(body.data);
}

/** Types the text at `step` ms per key, mistyping every `typoEvery`-th "e" (0 = never). */
function play(setup: TestSetup, seed: number, { step = 110, typoEvery = 0 } = {}): EngineEvent[] {
  const engine = new TypingEngine(buildTest(setup, seed).engine);
  let at = 1000;
  let index = 0;
  while (engine.status !== "finished") {
    const snapshot = engine.snapshot(at);
    const word = snapshot.words[snapshot.cursor.word];
    if (!word) break;
    const next = word.chars[snapshot.cursor.char]?.char ?? word.separator;
    const typo = typoEvery > 0 && index % typoEvery === typoEvery - 1 && next === "e";
    engine.insert(typo ? "r" : next, at);
    at += step + (index % 5) * 7; // humans are not metronomes (see the integrity checks)
    index++;
  }
  return [...engine.events];
}

async function submit(
  attemptId: string,
  setup: TestSetup,
  seed: number,
  options: { step?: number; typoEvery?: number } = {},
) {
  // Backdated so the simulated typing fits inside the time since issue, then put back: the
  // daily exam limit counts sittings started since UTC midnight, and a sitting left 20
  // minutes in the past would count as yesterday's in the first 20 minutes of a day.
  const { startedAt: issuedAt } = await prisma.typingAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    select: { startedAt: true },
  });
  await prisma.typingAttempt.update({
    where: { id: attemptId },
    data: { startedAt: new Date(Date.now() - 20 * 60_000) },
  });
  const response = await student.post(`/tests/${attemptId}/submit`, {
    events: play(setup, seed, options),
    flags: [],
  });
  const submitted = await read(response, submittedTestSchema);
  await prisma.typingAttempt.update({ where: { id: attemptId }, data: { startedAt: issuedAt } });
  return submitted;
}

const slug = (name: string) => `${name}-${run}`;
let courseId: string;
let passageId: string;
const lessons: z.infer<typeof adminLessonSchema>[] = [];
let examId: string;

beforeAll(async () => {
  server = await startTestServer(createApp());
  admin = await new TestClient(server.baseUrl).prime();
  student = await new TestClient(server.baseUrl).prime();
  const [adminEmail = "", studentEmail = ""] = emails;
  await admin.post("/auth/register", { email: adminEmail, username: `aa_${run}`, password });
  await student.post("/auth/register", { email: studentEmail, username: `as_${run}`, password });
  await prisma.user.update({ where: { email: adminEmail }, data: { role: "ADMIN" } });
  // The role travels in the access token: sign in again to pick it up.
  expect((await admin.post("/auth/login", { identifier: adminEmail, password })).status).toBe(200);
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
  await prisma.examTemplate.deleteMany({ where: { slug: { endsWith: run } } });
  await prisma.course.deleteMany({ where: { slug: { endsWith: run } } });
  await prisma.typingPassage.deleteMany({ where: { slug: { endsWith: run } } });
  await server.close();
});

describe("admin content management", () => {
  it("is admin-only", async () => {
    expect((await student.get("/admin/content/courses")).status).toBe(403);
    const anonymous = await new TestClient(server.baseUrl).prime();
    expect((await anonymous.get("/admin/content/courses")).status).toBe(401);
  });

  it("creates a passage, a course and lessons with exercises, and audits each write", async () => {
    passageId = (
      await read(
        await admin.post("/admin/content/passages", {
          slug: slug("exam-text"),
          languageCode: "en",
          kind: "PARAGRAPH",
          title: "Exam text",
          content: "the quick brown fox jumps over the lazy dog and then rests by the river",
        }),
        adminPassageSchema,
        201,
      )
    ).id;

    courseId = (
      await read(
        await admin.post("/admin/content/courses", {
          slug: slug("course"),
          title: "Test course",
          description: "A course for tests",
          category: "TOUCH_TYPING",
          level: "BEGINNER",
          languageCode: "en",
          position: 999,
          isPublished: true,
        }),
        adminCourseSchema,
        201,
      )
    ).id;

    for (const position of [1, 2]) {
      lessons.push(
        await read(
          await admin.post("/admin/content/lessons", {
            courseId,
            slug: `lesson-${position}`,
            unit: 1,
            position,
            title: `Lesson ${position}`,
            instructions: "Type the text.",
            targetWpm: 20,
            targetAccuracy: 90,
            isPublished: true,
            exercises: [
              {
                title: "Fixed text",
                type: "WORDS",
                config: { source: "text", text: "red fed bed led" },
              },
              {
                title: "Home row",
                type: "KEY_DRILL",
                config: { source: "keys", keys: "asdfjkl", wordCount: 10 },
              },
            ],
          }),
          adminLessonSchema,
          201,
        ),
      );
    }
    expect(lessons[0]?.exercises.map((exercise) => exercise.position)).toEqual([1, 2]);

    const audit = await prisma.adminAuditLog.findMany({
      where: { targetId: { in: [courseId, passageId] } },
      select: { action: true },
    });
    expect(audit.map((entry) => entry.action).sort()).toEqual([
      "content.courses.create",
      "content.passages.create",
    ]);
  });

  it("validates content, including rules across fields", async () => {
    const invalid = await admin.post("/admin/content/lessons", {
      courseId,
      slug: "bad",
      unit: 1,
      position: 9,
      title: "Bad",
      exercises: [{ title: "Passage", type: "PASSAGE", config: { source: "passage" } }],
    });
    expect(invalid.status).toBe(422);
    const noCriteria = await admin.post("/admin/content/exams", {
      slug: slug("exam-bad"),
      title: "Bad",
      description: "No criteria",
      languageCode: "en",
      durationSeconds: 60,
      passageId,
    });
    expect(noCriteria.status).toBe(422);
    const duplicate = await admin.post("/admin/content/passages", {
      slug: slug("exam-text"),
      languageCode: "en",
      kind: "PARAGRAPH",
      content: "again",
    });
    expect(duplicate.status).toBe(409);
  });

  it("creates and patches exam templates, re-validating the merged result", async () => {
    const exam = await read(
      await admin.post("/admin/content/exams", {
        slug: slug("exam"),
        title: "Test exam",
        description: "An exam for tests",
        languageCode: "en",
        durationSeconds: 60,
        passageId,
        minWpm: 10,
        minAccuracy: 90,
        maxAttemptsPerDay: 2,
        isPublished: true,
      }),
      adminExamSchema,
      201,
    );
    examId = exam.id;
    const patched = await read(
      await admin.patch(`/admin/content/exams/${examId}`, { title: "Renamed exam" }),
      adminExamSchema,
    );
    expect(patched).toMatchObject({ title: "Renamed exam", minWpm: 10, maxAttemptsPerDay: 2 });
    const broken = await admin.patch(`/admin/content/exams/${examId}`, { passageKind: "CODE" });
    expect(broken.status).toBe(422);
  });
});

describe("academy", () => {
  it("serves published courses publicly, with progress when signed in", async () => {
    const anonymous = await new TestClient(server.baseUrl).prime();
    const publicCourse = await read(
      await anonymous.get(`/courses/${slug("course")}`),
      courseDetailSchema,
    );
    expect(publicCourse.progress).toBeNull();
    expect(publicCourse.lessons.map((lesson) => lesson.status)).toEqual(["AVAILABLE", "AVAILABLE"]);

    const own = await read(await student.get(`/courses/${slug("course")}`), courseDetailSchema);
    expect(own.progress).toEqual({ completed: 0, total: 2 });
    expect(own.lessons.map((lesson) => lesson.status)).toEqual(["AVAILABLE", "LOCKED"]);

    const list = await read(await student.get("/courses"), z.array(courseSummarySchema));
    expect(list.some((course) => course.slug === slug("course"))).toBe(true);
  });

  it("refuses to start a locked lesson", async () => {
    const locked = lessons[1]?.exercises[0]?.id ?? "";
    expect((await student.post(`/courses/exercises/${locked}/start`)).status).toBe(403);
  });

  it("judges exercises against their targets and completes the lesson", async () => {
    const detail = await read(
      await student.get(`/courses/${slug("course")}/lessons/lesson-1`),
      lessonDetailSchema,
    );
    expect(detail).toMatchObject({ instructions: "Type the text.", next: { slug: "lesson-2" } });
    const [first, second] = detail.exercises;

    const start = async (id: string) =>
      read(await student.post(`/courses/exercises/${id}/start`), lessonSessionSchema, 201);

    const session = await start(first?.id ?? "");
    expect(session.setup).toMatchObject({ mode: "custom", customText: "red fed bed led" });
    const failed = await submit(session.attemptId, session.setup, session.seed, { typoEvery: 2 });
    expect(failed.lesson).toMatchObject({
      passed: false,
      lessonCompleted: false,
      status: "IN_PROGRESS",
    });

    const retry = await start(first?.id ?? "");
    const passed = await submit(retry.attemptId, retry.setup, retry.seed);
    expect(passed.lesson).toMatchObject({ passed: true, lessonCompleted: false });

    const drill = await start(second?.id ?? "");
    expect(drill.setup.customText).toMatch(/^[asdfjkl ]+$/);
    const done = await submit(drill.attemptId, drill.setup, drill.seed);
    expect(done.lesson).toMatchObject({ passed: true, lessonCompleted: true, status: "COMPLETED" });

    const course = await read(await student.get(`/courses/${slug("course")}`), courseDetailSchema);
    expect(course.lessons.map((lesson) => lesson.status)).toEqual(["COMPLETED", "AVAILABLE"]);
    const after = await read(
      await student.get(`/courses/${slug("course")}/lessons/lesson-1`),
      lessonDetailSchema,
    );
    expect(after.exercises[0]?.best).toMatchObject({ passed: true });
  });

  it("keeps a journal of the learner's runs and mistyped keys", async () => {
    const anonymous = await new TestClient(server.baseUrl).prime();
    expect((await anonymous.get(`/courses/${slug("course")}/journal`)).status).toBe(401);
    const journal = await read(
      await student.get(`/courses/${slug("course")}/journal`),
      courseJournalSchema,
    );
    expect(journal.runs).toHaveLength(3);
    expect(journal.runs.map((item) => item.passed)).toEqual([true, true, false]);
    expect(journal.runs[0]).toMatchObject({ lesson: "lesson-1", stage: 1 });
    // The failed run mistyped "e".
    expect(journal.keys.e?.errors).toBeGreaterThan(0);
    expect((await student.get("/courses/no-such-course/journal")).status).toBe(404);
  });

  it("shows admin edits at once (the content cache is cleared on write)", async () => {
    await read(
      await admin.patch(`/admin/content/lessons/${lessons[0]?.id ?? ""}`, { title: "Renamed" }),
      adminLessonSchema,
    );
    const detail = await read(
      await student.get(`/courses/${slug("course")}/lessons/lesson-1`),
      lessonDetailSchema,
    );
    expect(detail.title).toBe("Renamed");
    expect(detail.exercises).toHaveLength(2);
  });

  it("refuses to delete content that has results", async () => {
    expect((await admin.delete(`/admin/content/lessons/${lessons[0]?.id ?? ""}`)).status).toBe(409);
    expect((await admin.delete(`/admin/content/lessons/${lessons[1]?.id ?? ""}`)).status).toBe(204);
  });
});

describe("examinations", () => {
  let reportId: string;

  it("issues a timed sitting on the template's passage", async () => {
    const detail = await read(await student.get(`/exams/${slug("exam")}`), examDetailSchema);
    expect(detail.attempts).toMatchObject({ today: 0, remainingToday: 2 });

    const session = await read(
      await student.post(`/exams/${slug("exam")}/start`),
      examSessionSchema,
      201,
    );
    expect(session.setup).toMatchObject({ mode: "custom", timeLimitSeconds: 60 });
    expect(session.exam.criteria).toMatchObject({ minWpm: 10, minAccuracy: 90 });

    const submitted = await submit(session.attemptId, session.setup, session.seed);
    expect(submitted.exam?.passed).toBe(true);
    expect(submitted.exam?.checks.map((check) => check.criterion)).toEqual(["speed", "accuracy"]);
    reportId = session.attemptId;
  });

  it("freezes the criteria at issue time", async () => {
    const session = await read(
      await student.post(`/exams/${slug("exam")}/start`),
      examSessionSchema,
      201,
    );
    // Raised after the sitting was issued: it must not change this sitting's verdict.
    await admin.patch(`/admin/content/exams/${examId}`, { minWpm: 250 });
    const submitted = await submit(session.attemptId, session.setup, session.seed);
    expect(submitted.exam?.passed).toBe(true);
  });

  it("enforces the daily attempt limit", async () => {
    expect((await student.post(`/exams/${slug("exam")}/start`)).status).toBe(409);
  });

  it("reports the sitting to its owner only", async () => {
    const report = await read(await student.get(`/exams/attempts/${reportId}`), examReportSchema);
    expect(report).toMatchObject({ passed: true, status: "COMPLETED", progress: 1 });
    expect(report.speed.length).toBeGreaterThan(0);
    expect((await admin.get(`/exams/attempts/${reportId}`)).status).toBe(404);
  });

  it("fails a sitting that runs out of time when completion is required", async () => {
    await admin.patch(`/admin/content/exams/${examId}`, {
      minWpm: null,
      minAccuracy: null,
      requireCompletion: true,
      durationSeconds: 30,
      maxAttemptsPerDay: null,
    });
    const session = await read(
      await student.post(`/exams/${slug("exam")}/start`),
      examSessionSchema,
      201,
    );
    // ~1.5 s per key: the 30-second limit ends the sitting long before the text does.
    const submitted = await submit(session.attemptId, session.setup, session.seed, {
      step: 1500,
    });
    expect(submitted.exam).toMatchObject({ passed: false });
    expect(submitted.exam?.checks[0]).toMatchObject({ criterion: "completion", actual: 0 });
  });
});

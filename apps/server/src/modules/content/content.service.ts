import {
  courseInputSchema,
  examInputSchema,
  passageInputSchema,
  wordSetInputSchema,
  type AdminCourse,
  type AdminExam,
  type AdminLanguage,
  type AdminPassage,
  type AdminWordSet,
  type ContentListQuery,
  type CourseInput,
  type ExamInput,
  type LanguageInput,
  type PassageInput,
  type WordSetInput,
} from "@typinglab/shared";
import type { z } from "zod";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { HttpError } from "../../utils/http-error.js";
import { definedOnly } from "../../utils/http/filters.js";
import { toPage, toSkipTake } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { mergePatch, searchFilter, writeContent } from "./content.write.js";

/** Admin CRUD for languages, word sets, passages, courses and exam templates. */

type Patch = Record<string, unknown>;
const languageFilter = (query: ContentListQuery) =>
  query.language ? { languageCode: query.language } : {};

async function findOr404<T>(promise: Promise<T | null>, what: string): Promise<T> {
  const value = await promise;
  if (!value) throw HttpError.notFound(what);
  return value;
}

// --- Languages -----------------------------------------------------------------------------

const languageSelect = {
  code: true,
  name: true,
  nativeName: true,
  direction: true,
  isActive: true,
  _count: { select: { wordSets: true, passages: true, courses: true, exams: true } },
} satisfies Prisma.LanguageSelect;

function toLanguage(
  row: Prisma.LanguageGetPayload<{ select: typeof languageSelect }>,
): AdminLanguage {
  const { _count, ...language } = row;
  return { ...language, usage: _count };
}

export async function listLanguages(): Promise<AdminLanguage[]> {
  const rows = await prisma.language.findMany({ select: languageSelect, orderBy: { code: "asc" } });
  return rows.map(toLanguage);
}

export function createLanguage(actorId: string, input: LanguageInput) {
  return writeContent(actorId, "languages", "create", async (tx) => {
    const row = await tx.language.create({ data: input, select: languageSelect });
    return { value: toLanguage(row), target: { id: row.code, label: row.code } };
  });
}

export function updateLanguage(actorId: string, code: string, patch: Patch) {
  return writeContent(actorId, "languages", "update", async (tx) => {
    const row = await tx.language.update({
      where: { code },
      data: definedOnly(patch),
      select: languageSelect,
    });
    return { value: toLanguage(row), target: { id: code, label: code } };
  });
}

export function deleteLanguage(actorId: string, code: string) {
  return writeContent(actorId, "languages", "delete", async (tx) => {
    await tx.language.delete({ where: { code } });
    return { value: undefined, target: { id: code, label: code } };
  });
}

// --- Word sets -----------------------------------------------------------------------------

type WordSetRow = Prisma.WordSetGetPayload<object>;
const toWordSet = ({ createdAt: _created, updatedAt, ...row }: WordSetRow): AdminWordSet => ({
  ...row,
  updatedAt: updatedAt.toISOString(),
});

export async function listWordSets(query: ContentListQuery): Promise<Page<AdminWordSet>> {
  const where = { ...languageFilter(query), ...searchFilter(query.q, ["name", "slug"]) };
  const [rows, total] = await Promise.all([
    prisma.wordSet.findMany({ where, orderBy: { slug: "asc" }, ...toSkipTake(query) }),
    prisma.wordSet.count({ where }),
  ]);
  return toPage(rows.map(toWordSet), total, query);
}

export async function getWordSet(id: string) {
  return toWordSet(await findOr404(prisma.wordSet.findUnique({ where: { id } }), "Word set"));
}

/** Word lists are de-duplicated, keeping their order. */
const dedupe = (input: WordSetInput): WordSetInput => ({
  ...input,
  words: [...new Set(input.words)],
});

export function createWordSet(actorId: string, input: WordSetInput) {
  return writeContent(actorId, "word-sets", "create", async (tx) => {
    const row = await tx.wordSet.create({ data: dedupe(input) });
    return { value: toWordSet(row), target: { id: row.id, label: row.slug } };
  });
}

export async function updateWordSet(actorId: string, id: string, patch: Patch) {
  const current = toWordSet(
    await findOr404(prisma.wordSet.findUnique({ where: { id } }), "Word set"),
  );
  const input = mergePatch(wordSetInputSchema, strip(current, wordSetInputSchema), patch);
  return writeContent(actorId, "word-sets", "update", async (tx) => {
    const row = await tx.wordSet.update({ where: { id }, data: dedupe(input) });
    return { value: toWordSet(row), target: { id, label: row.slug } };
  });
}

export function deleteWordSet(actorId: string, id: string) {
  return writeContent(actorId, "word-sets", "delete", async (tx) => {
    const row = await tx.wordSet.delete({ where: { id } });
    return { value: undefined, target: { id, label: row.slug } };
  });
}

// --- Passages ------------------------------------------------------------------------------

type PassageRow = Prisma.TypingPassageGetPayload<object>;
const toPassage = (row: PassageRow): AdminPassage => ({
  id: row.id,
  slug: row.slug,
  languageCode: row.languageCode,
  kind: row.kind,
  title: row.title,
  content: row.content,
  attribution: row.attribution,
  codeLanguage: row.codeLanguage,
  difficulty: row.difficulty,
  isActive: row.isActive,
  updatedAt: row.updatedAt.toISOString(),
});

export async function listPassages(query: ContentListQuery): Promise<Page<AdminPassage>> {
  const where = {
    ...languageFilter(query),
    ...(query.kind && { kind: query.kind }),
    ...searchFilter(query.q, ["title", "slug", "content"]),
  };
  const [rows, total] = await Promise.all([
    prisma.typingPassage.findMany({
      where,
      orderBy: [{ kind: "asc" }, { title: "asc" }, { id: "asc" }],
      ...toSkipTake(query),
    }),
    prisma.typingPassage.count({ where }),
  ]);
  return toPage(rows.map(toPassage), total, query);
}

export async function getPassage(id: string) {
  return toPassage(await findOr404(prisma.typingPassage.findUnique({ where: { id } }), "Passage"));
}

export function createPassage(actorId: string, input: PassageInput) {
  return writeContent(actorId, "passages", "create", async (tx) => {
    const row = await tx.typingPassage.create({ data: { ...input, createdById: actorId } });
    return {
      value: toPassage(row),
      target: { id: row.id, label: row.slug ?? row.title ?? row.kind },
    };
  });
}

export async function updatePassage(actorId: string, id: string, patch: Patch) {
  const current = await getPassage(id);
  const input = mergePatch(passageInputSchema, strip(current, passageInputSchema), patch);
  return writeContent(actorId, "passages", "update", async (tx) => {
    const row = await tx.typingPassage.update({ where: { id }, data: input });
    return { value: toPassage(row), target: { id, label: row.slug ?? row.title ?? row.kind } };
  });
}

export function deletePassage(actorId: string, id: string) {
  return writeContent(actorId, "passages", "delete", async (tx) => {
    const row = await tx.typingPassage.delete({ where: { id } });
    return { value: undefined, target: { id, label: row.slug ?? row.title ?? row.kind } };
  });
}

// --- Courses -------------------------------------------------------------------------------

const courseSelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  category: true,
  level: true,
  languageCode: true,
  position: true,
  isPublished: true,
  updatedAt: true,
  _count: { select: { lessons: true } },
} satisfies Prisma.CourseSelect;

function toCourse(row: Prisma.CourseGetPayload<{ select: typeof courseSelect }>): AdminCourse {
  const { _count, updatedAt, ...course } = row;
  return { ...course, lessonCount: _count.lessons, updatedAt: updatedAt.toISOString() };
}

export async function listCourses(query: ContentListQuery): Promise<Page<AdminCourse>> {
  const where = { ...languageFilter(query), ...searchFilter(query.q, ["title", "slug"]) };
  const [rows, total] = await Promise.all([
    prisma.course.findMany({
      where,
      select: courseSelect,
      orderBy: [{ position: "asc" }, { id: "asc" }],
      ...toSkipTake(query),
    }),
    prisma.course.count({ where }),
  ]);
  return toPage(rows.map(toCourse), total, query);
}

export async function getCourse(id: string) {
  return toCourse(
    await findOr404(prisma.course.findUnique({ where: { id }, select: courseSelect }), "Course"),
  );
}

export function createCourse(actorId: string, input: CourseInput) {
  return writeContent(actorId, "courses", "create", async (tx) => {
    const row = await tx.course.create({ data: input, select: courseSelect });
    return { value: toCourse(row), target: { id: row.id, label: row.slug } };
  });
}

export async function updateCourse(actorId: string, id: string, patch: Patch) {
  const current = await getCourse(id);
  const input = mergePatch(courseInputSchema, strip(current, courseInputSchema), patch);
  return writeContent(actorId, "courses", "update", async (tx) => {
    const row = await tx.course.update({ where: { id }, data: input, select: courseSelect });
    return { value: toCourse(row), target: { id, label: row.slug } };
  });
}

/** Deleting a course deletes its lessons; refused while any exercise has attempts. */
export function deleteCourse(actorId: string, id: string) {
  return writeContent(actorId, "courses", "delete", async (tx) => {
    const row = await tx.course.delete({ where: { id } });
    return { value: undefined, target: { id, label: row.slug } };
  });
}

// --- Exam templates ------------------------------------------------------------------------

type ExamRow = Prisma.ExamTemplateGetPayload<object> & { _count: { attempts: number } };

function toExam(row: ExamRow): AdminExam {
  const { _count, updatedAt, createdAt: _created, ...exam } = row;
  return { ...exam, attemptCount: _count.attempts, updatedAt: updatedAt.toISOString() };
}

export async function listExams(query: ContentListQuery): Promise<Page<AdminExam>> {
  const where = { ...languageFilter(query), ...searchFilter(query.q, ["title", "slug"]) };
  const [rows, total] = await Promise.all([
    prisma.examTemplate.findMany({
      where,
      include: { _count: { select: { attempts: true } } },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      ...toSkipTake(query),
    }),
    prisma.examTemplate.count({ where }),
  ]);
  return toPage(rows.map(toExam), total, query);
}

export async function getExam(id: string) {
  return toExam(
    await findOr404(
      prisma.examTemplate.findUnique({
        where: { id },
        include: { _count: { select: { attempts: true } } },
      }),
      "Exam",
    ),
  );
}

export function createExam(actorId: string, input: ExamInput) {
  return writeContent(actorId, "exams", "create", async (tx) => {
    const row = await tx.examTemplate.create({
      data: input,
      include: { _count: { select: { attempts: true } } },
    });
    return { value: toExam(row), target: { id: row.id, label: row.slug } };
  });
}

/** Sittings keep the criteria they were issued with, so edits never change past verdicts. */
export async function updateExam(actorId: string, id: string, patch: Patch) {
  const current = await getExam(id);
  const input = mergePatch(examInputSchema, strip(current, examInputSchema), patch);
  return writeContent(actorId, "exams", "update", async (tx) => {
    const row = await tx.examTemplate.update({
      where: { id },
      data: input,
      include: { _count: { select: { attempts: true } } },
    });
    return { value: toExam(row), target: { id, label: row.slug } };
  });
}

export function deleteExam(actorId: string, id: string) {
  return writeContent(actorId, "exams", "delete", async (tx) => {
    const row = await tx.examTemplate.delete({ where: { id } });
    return { value: undefined, target: { id, label: row.slug } };
  });
}

// --- Helpers -------------------------------------------------------------------------------

/** The stored item reduced to the fields of an input schema (drops ids, counts, dates). */
function strip<S extends z.ZodObject>(item: object, schema: S): z.input<S> {
  const keys = new Set(Object.keys(schema.shape));
  return Object.fromEntries(Object.entries(item).filter(([key]) => keys.has(key))) as z.input<S>;
}

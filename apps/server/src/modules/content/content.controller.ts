import {
  contentIdParamsSchema,
  contentListQuerySchema,
  courseInputSchema,
  coursePatchSchema,
  examInputSchema,
  examPatchSchema,
  languageInputSchema,
  languageParamsSchema,
  languagePatchSchema,
  lessonInputSchema,
  lessonPatchSchema,
  passageInputSchema,
  passagePatchSchema,
  wordSetInputSchema,
  wordSetPatchSchema,
} from "@typinglab/shared";
import type { RequestHandler } from "express";
import type { z } from "zod";

import { handle } from "../../utils/http/handler.js";
import * as lessons from "./content.lessons.js";
import * as content from "./content.service.js";

type Id = string;
type Body<S extends z.ZodType> = z.output<S>;

/** The five standard actions for a resource addressed by id. */
function resource<C extends z.ZodType, P extends z.ZodType>(
  schemas: { create: C; patch: P },
  actions: {
    list: (query: z.output<typeof contentListQuerySchema>) => unknown;
    get: (id: Id) => unknown;
    create: (actorId: Id, input: Body<C>) => unknown;
    update: (actorId: Id, id: Id, patch: Body<P>) => unknown;
    remove: (actorId: Id, id: Id) => unknown;
  },
): Record<"list" | "get" | "create" | "update" | "remove", RequestHandler> {
  return {
    list: handle({ query: contentListQuerySchema, auth: "required" }, ({ query }) =>
      actions.list(query),
    ),
    get: handle({ params: contentIdParamsSchema, auth: "required" }, ({ params }) =>
      actions.get(params.id),
    ),
    create: handle({ body: schemas.create, auth: "required", status: 201 }, ({ body, auth }) =>
      actions.create(auth.userId, body as Body<C>),
    ),
    update: handle(
      { params: contentIdParamsSchema, body: schemas.patch, auth: "required" },
      ({ params, body, auth }) => actions.update(auth.userId, params.id, body as Body<P>),
    ),
    remove: handle({ params: contentIdParamsSchema, auth: "required" }, ({ params, auth }) =>
      actions.remove(auth.userId, params.id),
    ),
  };
}

export const contentController = {
  languages: {
    list: handle({ auth: "required" }, () => content.listLanguages()),
    create: handle({ body: languageInputSchema, auth: "required", status: 201 }, ({ body, auth }) =>
      content.createLanguage(auth.userId, body),
    ),
    update: handle(
      { params: languageParamsSchema, body: languagePatchSchema, auth: "required" },
      ({ params, body, auth }) => content.updateLanguage(auth.userId, params.code, body),
    ),
    remove: handle({ params: languageParamsSchema, auth: "required" }, ({ params, auth }) =>
      content.deleteLanguage(auth.userId, params.code),
    ),
  },
  wordSets: resource(
    { create: wordSetInputSchema, patch: wordSetPatchSchema },
    {
      list: content.listWordSets,
      get: content.getWordSet,
      create: content.createWordSet,
      update: content.updateWordSet,
      remove: content.deleteWordSet,
    },
  ),
  passages: resource(
    { create: passageInputSchema, patch: passagePatchSchema },
    {
      list: content.listPassages,
      get: content.getPassage,
      create: content.createPassage,
      update: content.updatePassage,
      remove: content.deletePassage,
    },
  ),
  courses: resource(
    { create: courseInputSchema, patch: coursePatchSchema },
    {
      list: content.listCourses,
      get: content.getCourse,
      create: content.createCourse,
      update: content.updateCourse,
      remove: content.deleteCourse,
    },
  ),
  lessons: resource(
    { create: lessonInputSchema, patch: lessonPatchSchema },
    {
      list: lessons.listLessons,
      get: lessons.getLesson,
      create: lessons.createLesson,
      update: lessons.updateLesson,
      remove: lessons.deleteLesson,
    },
  ),
  exams: resource(
    { create: examInputSchema, patch: examPatchSchema },
    {
      list: content.listExams,
      get: content.getExam,
      create: content.createExam,
      update: content.updateExam,
      remove: content.deleteExam,
    },
  ),
};

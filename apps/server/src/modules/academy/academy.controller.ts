import {
  courseParamsSchema,
  coursesQuerySchema,
  exerciseParamsSchema,
  lessonParamsSchema,
} from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import {
  getCourse,
  getCourseJournal,
  getLesson,
  listCourses,
  startExercise,
} from "./academy.service.js";

export const academyController = {
  listCourses: handle({ query: coursesQuerySchema, auth: "optional" }, ({ query, auth }) =>
    listCourses(query, auth?.userId),
  ),
  getCourse: handle({ params: courseParamsSchema, auth: "optional" }, ({ params, auth }) =>
    getCourse(params.slug, auth?.userId),
  ),
  getLesson: handle({ params: lessonParamsSchema, auth: "optional" }, ({ params, auth }) =>
    getLesson(params.slug, params.lesson, auth?.userId),
  ),
  getJournal: handle({ params: courseParamsSchema, auth: "required" }, ({ params, auth }) =>
    getCourseJournal(auth.userId, params.slug),
  ),
  startExercise: handle(
    { params: exerciseParamsSchema, auth: "required", status: 201 },
    ({ params, auth }) => startExercise(auth.userId, params.exerciseId),
  ),
};

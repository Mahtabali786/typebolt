import { attemptParamsSchema, examParamsSchema, examsQuerySchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { getExam, getReport, listAttempts, listExams, startExam } from "./exams.service.js";

export const examsController = {
  list: handle({ query: examsQuerySchema }, ({ query }) => listExams(query)),
  get: handle({ params: examParamsSchema, auth: "optional" }, ({ params, auth }) =>
    getExam(params.slug, auth?.userId),
  ),
  start: handle({ params: examParamsSchema, auth: "required", status: 201 }, ({ params, auth }) =>
    startExam(auth.userId, params.slug),
  ),
  attempts: handle({ auth: "required" }, ({ auth }) => listAttempts(auth.userId)),
  report: handle({ params: attemptParamsSchema, auth: "required" }, ({ params, auth }) =>
    getReport(auth.userId, params.attemptId),
  ),
};

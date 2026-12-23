import {
  exercisesQuerySchema,
  keyReportQuerySchema,
  startPracticeRequestSchema,
} from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import {
  getKeyReport,
  getProfile,
  getProgress,
  listExercises,
  startSession,
} from "./practice.service.js";

export const practiceController = {
  listExercises: handle({ query: exercisesQuerySchema }, ({ query }) => listExercises(query)),
  profile: handle({ auth: "required" }, ({ auth }) => getProfile(auth.userId)),
  keys: handle({ query: keyReportQuerySchema, auth: "required" }, ({ query, auth }) =>
    getKeyReport(auth.userId, query.language),
  ),
  progress: handle({ auth: "required" }, ({ auth }) => getProgress(auth.userId)),
  start: handle(
    { body: startPracticeRequestSchema, auth: "required", status: 201 },
    ({ body, auth }) => startSession(auth.userId, body),
  ),
};

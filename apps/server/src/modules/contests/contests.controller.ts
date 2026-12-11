import {
  contestParamsSchema,
  contestsQuerySchema,
  createContestSchema,
  dailyContestQuerySchema,
} from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import {
  contestStats,
  createContest,
  getContest,
  getDailyContest,
  getWeeklyContest,
  listContests,
  startContest,
} from "./contests.service.js";

export const contestsController = {
  list: handle({ query: contestsQuerySchema }, ({ query }) => listContests(query)),
  stats: handle({}, () => contestStats()),
  daily: handle({ query: dailyContestQuerySchema }, ({ query }) => getDailyContest(query.language)),
  weekly: handle({ query: dailyContestQuerySchema }, ({ query }) =>
    getWeeklyContest(query.language),
  ),
  get: handle({ params: contestParamsSchema, auth: "optional" }, ({ params, auth }) =>
    getContest(params.code, auth?.userId),
  ),
  create: handle({ body: createContestSchema, auth: "required", status: 201 }, ({ body, auth }) =>
    createContest(auth.userId, body),
  ),
  start: handle(
    { params: contestParamsSchema, auth: "required", status: 201 },
    ({ params, auth }) => startContest(auth.userId, params.code),
  ),
};

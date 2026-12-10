import { contestParamsSchema, contestsQuerySchema, createContestSchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import {
  contestStats,
  createContest,
  getContest,
  listContests,
  startContest,
} from "./contests.service.js";

export const contestsController = {
  list: handle({ query: contestsQuerySchema }, ({ query }) => listContests(query)),
  stats: handle({}, () => contestStats()),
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

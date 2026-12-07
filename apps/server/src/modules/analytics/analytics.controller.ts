import { analyticsFiltersSchema, analyticsSummaryQuerySchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import {
  getErrors,
  getKeys,
  getOverview,
  getPersonalBests,
  getSummary,
  getTypingDna,
} from "./analytics.service.js";

export const analyticsController = {
  summary: handle({ query: analyticsSummaryQuerySchema, auth: "required" }, ({ query, auth }) =>
    getSummary(auth.userId, query.range),
  ),
  overview: handle({ query: analyticsFiltersSchema, auth: "required" }, ({ query, auth }) =>
    getOverview(auth.userId, query),
  ),
  keys: handle({ query: analyticsFiltersSchema, auth: "required" }, ({ query, auth }) =>
    getKeys(auth.userId, query),
  ),
  errors: handle({ query: analyticsFiltersSchema, auth: "required" }, ({ query, auth }) =>
    getErrors(auth.userId, query),
  ),
  personalBests: handle({ auth: "required" }, ({ auth }) => getPersonalBests(auth.userId)),
  dna: handle({ auth: "required" }, ({ auth }) => getTypingDna(auth.userId)),
};

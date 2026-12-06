import { analyticsSummaryQuerySchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { getSummary } from "./analytics.service.js";

export const analyticsController = {
  summary: handle({ query: analyticsSummaryQuerySchema, auth: "required" }, ({ query, auth }) =>
    getSummary(auth.userId, query.range),
  ),
};

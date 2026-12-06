import { matchmakingHistoryQuerySchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { listHistory } from "./matchmaking.service.js";

export const matchmakingController = {
  history: handle({ query: matchmakingHistoryQuerySchema, auth: "required" }, ({ query, auth }) =>
    listHistory(auth.userId, query),
  ),
};

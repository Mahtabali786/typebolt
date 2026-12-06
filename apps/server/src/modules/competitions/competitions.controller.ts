import { competitionParamsSchema, competitionsQuerySchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { getCompetition, listPublicLobbies } from "./competitions.service.js";

export const competitionsController = {
  list: handle({ query: competitionsQuerySchema }, ({ query }) => listPublicLobbies(query)),
  get: handle({ params: competitionParamsSchema }, ({ params }) => getCompetition(params.id)),
};

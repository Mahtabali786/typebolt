import { challengeParamsSchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { getCurrentChallenges, startChallenge } from "./challenges.service.js";

export const challengesController = {
  current: handle({ auth: "optional" }, ({ auth }) => getCurrentChallenges(auth?.userId)),
  start: handle(
    { params: challengeParamsSchema, auth: "required", status: 201 },
    ({ params, auth }) => startChallenge(auth.userId, params.id),
  ),
};

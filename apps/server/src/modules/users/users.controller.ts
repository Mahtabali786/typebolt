import { usernameParamsSchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { getCurrentUser, getPublicProfile } from "./users.service.js";

export const usersController = {
  me: handle({ auth: "required" }, ({ auth }) => getCurrentUser(auth)),
  profile: handle({ params: usernameParamsSchema, auth: "optional" }, ({ params, auth }) =>
    getPublicProfile(params.username, auth),
  ),
};

import { createReportSchema, usernameBodySchema, usernameParamSchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import {
  acceptFriendRequest,
  blockUser,
  listBlocked,
  listFriends,
  listRequests,
  removeFriend,
  removeFriendRequest,
  reportUser,
  sendFriendRequest,
  unblockUser,
} from "./social.service.js";

const byName = { params: usernameParamSchema, auth: "required" } as const;

export const socialController = {
  friends: handle({ auth: "required" }, ({ auth }) => listFriends(auth)),
  requests: handle({ auth: "required" }, ({ auth }) => listRequests(auth)),
  sendRequest: handle({ body: usernameBodySchema, auth: "required" }, ({ body, auth }) =>
    sendFriendRequest(auth, body.username),
  ),
  acceptRequest: handle(byName, ({ params, auth }) => acceptFriendRequest(auth, params.username)),
  removeRequest: handle(byName, ({ params, auth }) => removeFriendRequest(auth, params.username)),
  removeFriend: handle(byName, ({ params, auth }) => removeFriend(auth, params.username)),
  blocked: handle({ auth: "required" }, ({ auth }) => listBlocked(auth)),
  block: handle({ body: usernameBodySchema, auth: "required" }, ({ body, auth }) =>
    blockUser(auth, body.username),
  ),
  unblock: handle(byName, ({ params, auth }) => unblockUser(auth, params.username)),
  report: handle({ body: createReportSchema, auth: "required", status: 201 }, ({ body, auth }) =>
    reportUser(auth, body),
  ),
};

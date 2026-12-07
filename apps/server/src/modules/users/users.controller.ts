import {
  paginationQuerySchema,
  updateProfileRequestSchema,
  updateUserPreferencesRequestSchema,
  updateUserSettingsRequestSchema,
  usernameParamsSchema,
} from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { profileOverview, profileRaces } from "./users.overview.js";
import {
  getCurrentUser,
  getPreferences,
  getPublicProfile,
  getSettings,
  removeAvatar,
  setAvatar,
  updatePreferences,
  updateProfile,
  updateSettings,
} from "./users.service.js";

export const usersController = {
  me: handle({ auth: "required" }, ({ auth }) => getCurrentUser(auth)),
  updateProfile: handle({ body: updateProfileRequestSchema, auth: "required" }, ({ body, auth }) =>
    updateProfile(auth, body),
  ),
  setAvatar: handle({ auth: "required" }, ({ auth, req }) =>
    setAvatar(auth, req.get("content-type")?.split(";")[0]?.trim(), req.body),
  ),
  removeAvatar: handle({ auth: "required" }, ({ auth }) => removeAvatar(auth)),
  settings: handle({ auth: "required" }, ({ auth }) => getSettings(auth)),
  updateSettings: handle(
    { body: updateUserSettingsRequestSchema, auth: "required" },
    ({ body, auth }) => updateSettings(auth, body),
  ),
  preferences: handle({ auth: "required" }, ({ auth }) => getPreferences(auth)),
  updatePreferences: handle(
    { body: updateUserPreferencesRequestSchema, auth: "required" },
    ({ body, auth }) => updatePreferences(auth, body),
  ),
  profile: handle({ params: usernameParamsSchema, auth: "optional" }, ({ params, auth }) =>
    getPublicProfile(params.username, auth),
  ),
  overview: handle({ params: usernameParamsSchema, auth: "optional" }, ({ params, auth }) =>
    profileOverview(params.username, auth),
  ),
  races: handle(
    { params: usernameParamsSchema, query: paginationQuerySchema, auth: "optional" },
    ({ params, query, auth }) => profileRaces(params.username, auth, query),
  ),
};

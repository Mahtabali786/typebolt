import {
  achievementPatchSchema,
  adminChallengeQuerySchema,
  adminCompetitionQuerySchema,
  adminIdParamsSchema,
  adminReportQuerySchema,
  adminUserQuerySchema,
  auditLogQuerySchema,
  cancelRoomSchema,
  challengeInputSchema,
  challengePatchSchema,
  changeRoleSchema,
  platformSettingsPatchSchema,
  reactivateUserSchema,
  resolveReportSchema,
  roomCodeSchema,
  suspendUserSchema,
} from "@typinglab/shared";
import { z } from "zod";

import { handle } from "../../utils/http/handler.js";
import { getPlatformSettings, updatePlatformSettings } from "../platform/platform.service.js";
import { listAchievementsForAdmin, updateAchievement } from "./admin.achievements.js";
import {
  createChallenge,
  deleteChallenge,
  listChallenges,
  updateChallenge,
} from "./admin.challenges.js";
import { cancelRoom, listCompetitions, liveRooms } from "./admin.competitions.js";
import { adminDashboard } from "./admin.dashboard.js";
import { listReports, resolveReport } from "./admin.reports.js";
import { listAuditLogs } from "./admin.service.js";
import { changeRole, getUser, listUsers, reactivateUser, suspendUser } from "./admin.users.js";

const byId = { params: adminIdParamsSchema, auth: "required" } as const;

export const adminController = {
  /** The signed-in staff member's role and permissions, from the database. */
  me: handle({ auth: "required" }, ({ auth }) => ({ role: auth.role })),
  dashboard: handle({ auth: "required" }, () => adminDashboard()),
  auditLogs: handle({ query: auditLogQuerySchema, auth: "required" }, ({ query }) =>
    listAuditLogs(query),
  ),

  users: handle({ query: adminUserQuerySchema, auth: "required" }, ({ query }) => listUsers(query)),
  user: handle(byId, ({ params }) => getUser(params.id)),
  suspend: handle({ ...byId, body: suspendUserSchema }, ({ params, body, auth }) =>
    suspendUser(auth, params.id, body),
  ),
  reactivate: handle({ ...byId, body: reactivateUserSchema }, ({ params, body, auth }) =>
    reactivateUser(auth, params.id, body),
  ),
  changeRole: handle({ ...byId, body: changeRoleSchema }, ({ params, body, auth }) =>
    changeRole(auth, params.id, body),
  ),

  reports: handle({ query: adminReportQuerySchema, auth: "required" }, ({ query }) =>
    listReports(query),
  ),
  resolveReport: handle({ ...byId, body: resolveReportSchema }, ({ params, body, auth }) =>
    resolveReport(auth, params.id, body),
  ),

  liveRooms: handle({ auth: "required" }, () => liveRooms()),
  competitions: handle({ query: adminCompetitionQuerySchema, auth: "required" }, ({ query }) =>
    listCompetitions(query),
  ),
  cancelRoom: handle(
    { params: z.object({ code: roomCodeSchema }), body: cancelRoomSchema, auth: "required" },
    ({ params, body, auth }) => cancelRoom(auth, params.code, body.reason),
  ),

  achievements: handle({ auth: "required" }, () => listAchievementsForAdmin()),
  updateAchievement: handle({ ...byId, body: achievementPatchSchema }, ({ params, body, auth }) =>
    updateAchievement(auth, params.id, body),
  ),

  challenges: handle({ query: adminChallengeQuerySchema, auth: "required" }, ({ query }) =>
    listChallenges(query),
  ),
  createChallenge: handle(
    { body: challengeInputSchema, auth: "required", status: 201 },
    ({ body, auth }) => createChallenge(auth, body),
  ),
  updateChallenge: handle({ ...byId, body: challengePatchSchema }, ({ params, body, auth }) =>
    updateChallenge(auth, params.id, body),
  ),
  deleteChallenge: handle(byId, ({ params, auth }) => deleteChallenge(auth, params.id)),

  settings: handle({ auth: "required" }, () => getPlatformSettings()),
  updateSettings: handle(
    { body: platformSettingsPatchSchema, auth: "required" },
    ({ body, auth }) => updatePlatformSettings(auth.userId, body),
  ),
};

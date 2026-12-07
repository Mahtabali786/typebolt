import { z } from "zod";

import {
  ALL_REPORT_REASONS,
  PROFILE_VISIBILITIES,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  USER_ROLES,
  USER_STATUSES,
} from "../constants/enums.js";
import { isoDateTime } from "./api.js";
import {
  dateRangeQueryShape,
  paginationQueryShape,
  refineDateRange,
  sortQuery,
  uuidParam,
} from "./query.js";

export const auditLogQuerySchema = z
  .object({
    ...paginationQueryShape,
    ...dateRangeQueryShape,
    sort: sortQuery(["createdAt"], "-createdAt"),
    action: z.string().max(100).optional(),
    actorId: uuidParam.optional(),
    targetType: z.string().max(50).optional(),
  })
  .superRefine(refineDateRange);
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

export const auditLogEntrySchema = z.object({
  id: z.uuid(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  metadata: z.unknown(),
  actor: z.object({ id: z.uuid(), username: z.string() }).nullable(),
  createdAt: isoDateTime,
});
export type AuditLogEntry = z.infer<typeof auditLogEntrySchema>;

// --- Dashboard ------------------------------------------------------------------------------

const activityPointSchema = z.object({
  /** "YYYY-MM-DD" (daily) or "YYYY-MM" (monthly), UTC. */
  period: z.string(),
  activeUsers: z.number().int(),
  testsCompleted: z.number().int(),
  races: z.number().int(),
  signups: z.number().int(),
});
export type ActivityPoint = z.infer<typeof activityPointSchema>;

/** Aggregates only: no user appears in the dashboard. */
export const adminDashboardSchema = z.object({
  totals: z.object({
    registeredUsers: z.number().int(),
    /** Users with a completed test or race in the last 30 days. */
    activeUsers30d: z.number().int(),
    activeUsersToday: z.number().int(),
    suspendedUsers: z.number().int(),
    testsCompleted: z.number().int(),
    competitionsCompleted: z.number().int(),
    /** Live race rooms on this server right now. */
    activeRooms: z.number().int(),
    playersInRooms: z.number().int(),
    openReports: z.number().int(),
  }),
  /** The last 30 days. */
  daily: z.array(activityPointSchema),
  /** The last 12 months. */
  monthly: z.array(activityPointSchema),
  /** Completed tests in the last 30 days by configuration, most played first. */
  popularModes: z.array(z.object({ label: z.string(), tests: z.number().int() })),
  computedAt: isoDateTime,
});
export type AdminDashboard = z.infer<typeof adminDashboardSchema>;

// --- Users ----------------------------------------------------------------------------------

export const adminUserQuerySchema = z.object({
  ...paginationQueryShape,
  /** Matches username or display name (not email). */
  q: z.string().trim().max(50).optional(),
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
  sort: sortQuery(["createdAt", "username", "lastActiveAt"], "-createdAt"),
});
export type AdminUserQuery = z.infer<typeof adminUserQuerySchema>;

/**
 * What staff see about a user. Deliberately excluded: email address, password hash,
 * sessions, IP addresses, keystroke data and private settings.
 */
export const adminUserSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  role: z.enum(USER_ROLES),
  status: z.enum(USER_STATUSES),
  emailVerified: z.boolean(),
  createdAt: isoDateTime,
  lastActiveAt: isoDateTime.nullable(),
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const adminUserDetailSchema = adminUserSchema.extend({
  visibility: z.enum(PROFILE_VISIBILITIES),
  stats: z.object({
    testsCompleted: z.number().int(),
    flaggedTests: z.number().int(),
    races: z.number().int(),
    reportsAgainst: z.number().int(),
    openReportsAgainst: z.number().int(),
  }),
  /** Staff actions on this account, newest first. */
  history: z.array(auditLogEntrySchema),
});
export type AdminUserDetail = z.infer<typeof adminUserDetailSchema>;

/**
 * Suspending needs a reason (kept in the audit log) and the username typed again, so a
 * misclick on the wrong row can't suspend someone.
 */
export const suspendUserSchema = z.strictObject({
  reason: z.string().trim().min(3).max(500),
  confirmUsername: z.string().trim().min(1).max(40),
});
export type SuspendUserRequest = z.infer<typeof suspendUserSchema>;

export const reactivateUserSchema = z.strictObject({
  reason: z.string().trim().min(3).max(500),
});

export const changeRoleSchema = z.strictObject({
  role: z.enum(USER_ROLES),
  reason: z.string().trim().min(3).max(500),
  confirmUsername: z.string().trim().min(1).max(40),
});
export type ChangeRoleRequest = z.infer<typeof changeRoleSchema>;

// --- Reports --------------------------------------------------------------------------------

export const adminReportQuerySchema = z.object({
  ...paginationQueryShape,
  /** Default: the open queue (OPEN and REVIEWING). */
  status: z.enum([...REPORT_STATUSES, "active", "all"]).default("active"),
  reason: z.enum(ALL_REPORT_REASONS).optional(),
  targetType: z.enum(REPORT_TARGET_TYPES).optional(),
  sort: sortQuery(["createdAt"], "createdAt"),
});
export type AdminReportQuery = z.infer<typeof adminReportQuerySchema>;

/** The reported thing, summarised for review (public facts only). */
export const reportTargetSchema = z.object({
  type: z.enum(REPORT_TARGET_TYPES),
  id: z.uuid(),
  /** Short description: a username, "68 wpm · 97% · flagged", a race code… */
  label: z.string(),
  /** The user concerned, for user, result and race reports. */
  user: z.object({ id: z.uuid(), username: z.string(), status: z.enum(USER_STATUSES) }).nullable(),
  /** Result reports: whether the result still counts. */
  attempt: z
    .object({
      wpm: z.number().nullable(),
      accuracy: z.number().nullable(),
      integrityStatus: z.string(),
      status: z.string(),
      integrityFlags: z.array(z.string()),
    })
    .nullable(),
  exists: z.boolean(),
});

export const adminReportSchema = z.object({
  id: z.uuid(),
  reason: z.enum(ALL_REPORT_REASONS),
  status: z.enum(REPORT_STATUSES),
  details: z.string().nullable(),
  reporter: z.object({ id: z.uuid(), username: z.string() }).nullable(),
  target: reportTargetSchema,
  resolvedBy: z.object({ id: z.uuid(), username: z.string() }).nullable(),
  resolvedAt: isoDateTime.nullable(),
  resolutionNote: z.string().nullable(),
  /** Other reports about the same target. */
  relatedReports: z.number().int(),
  createdAt: isoDateTime,
});
export type AdminReport = z.infer<typeof adminReportSchema>;

export const resolveReportSchema = z.strictObject({
  status: z.enum(["REVIEWING", "RESOLVED", "DISMISSED"]),
  note: z.string().trim().max(1000).optional(),
  /** Result reports: stop the result counting (records, leaderboards, achievements). */
  invalidateResult: z.boolean().default(false),
});
export type ResolveReportRequest = z.input<typeof resolveReportSchema>;

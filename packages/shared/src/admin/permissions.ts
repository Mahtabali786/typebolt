import type { UserRole } from "../constants/enums.js";

/**
 * Role-based access control for the admin area (docs/ADMIN.md §2). The server checks a
 * permission on every admin route, against the role stored in the database (not the one
 * in the access token); the web app uses the same map only to decide what to show.
 */
export const PERMISSIONS = [
  /** The dashboard overview. */
  "dashboard.view",
  /** Find users and see their (non-sensitive) account details. */
  "users.view",
  /** Suspend and reactivate player accounts. */
  "users.moderate",
  /** Change roles, and suspend staff. */
  "users.roles",
  "reports.view",
  /** Change a report's status, invalidate a reported result. */
  "reports.resolve",
  /** Lessons, courses, exams, passages, word sets and languages. */
  "content.manage",
  "competitions.view",
  /** Cancel a live race room. */
  "competitions.manage",
  "achievements.manage",
  "challenges.manage",
  "settings.manage",
  "audit.view",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const MODERATOR: readonly Permission[] = [
  "dashboard.view",
  "users.view",
  "users.moderate",
  "reports.view",
  "reports.resolve",
  "competitions.view",
  "competitions.manage",
];

export const ROLE_PERMISSIONS: Readonly<Record<UserRole, readonly Permission[]>> = {
  USER: [],
  MODERATOR,
  ADMIN: PERMISSIONS,
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Whether the role may open the admin area at all. */
export function isStaff(role: UserRole): boolean {
  return ROLE_PERMISSIONS[role].length > 0;
}

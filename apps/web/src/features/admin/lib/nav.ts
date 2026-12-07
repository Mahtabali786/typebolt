import { hasPermission, type Permission, type UserRole } from "@typinglab/shared";

/**
 * Admin navigation. Each section names the permission the server requires for it; the
 * menu only shows what the role can open (the API is still what enforces it).
 */
export interface AdminSection {
  href: string;
  label: string;
  permission: Permission;
}

export const ADMIN_SECTIONS: readonly AdminSection[] = [
  { href: "/admin", label: "Overview", permission: "dashboard.view" },
  { href: "/admin/users", label: "Users", permission: "users.view" },
  { href: "/admin/reports", label: "Reports", permission: "reports.view" },
  { href: "/admin/competitions", label: "Competitions", permission: "competitions.view" },
  { href: "/admin/content", label: "Content", permission: "content.manage" },
  { href: "/admin/challenges", label: "Challenges", permission: "challenges.manage" },
  { href: "/admin/achievements", label: "Achievements", permission: "achievements.manage" },
  { href: "/admin/settings", label: "Settings", permission: "settings.manage" },
  { href: "/admin/audit", label: "Audit log", permission: "audit.view" },
];

export function sectionsFor(role: UserRole): AdminSection[] {
  return ADMIN_SECTIONS.filter((section) => hasPermission(role, section.permission));
}

/** The section a path belongs to (the longest matching prefix). */
export function activeSection(pathname: string): AdminSection | undefined {
  return [...ADMIN_SECTIONS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((section) => pathname === section.href || pathname.startsWith(`${section.href}/`));
}

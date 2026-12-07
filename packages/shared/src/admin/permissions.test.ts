import { describe, expect, it } from "vitest";

import { hasPermission, isStaff, PERMISSIONS } from "./permissions.js";

describe("admin permissions", () => {
  it("gives players nothing and admins everything", () => {
    expect(isStaff("USER")).toBe(false);
    expect(PERMISSIONS.some((permission) => hasPermission("USER", permission))).toBe(false);
    expect(PERMISSIONS.every((permission) => hasPermission("ADMIN", permission))).toBe(true);
  });

  it("limits moderators to moderation", () => {
    expect(isStaff("MODERATOR")).toBe(true);
    expect(hasPermission("MODERATOR", "reports.resolve")).toBe(true);
    expect(hasPermission("MODERATOR", "users.moderate")).toBe(true);
    for (const permission of [
      "users.roles",
      "content.manage",
      "settings.manage",
      "achievements.manage",
      "challenges.manage",
      "audit.view",
    ] as const) {
      expect(hasPermission("MODERATOR", permission)).toBe(false);
    }
  });
});

import { describe, expect, it } from "vitest";

import {
  emailSchema,
  loginRequestSchema,
  passwordSchema,
  registerRequestSchema,
  usernameSchema,
} from "./auth.js";
import {
  isValidTimeZone,
  updateProfileRequestSchema,
  updateUserSettingsRequestSchema,
} from "./users.js";

describe("account field rules", () => {
  it("normalises email and username to lower case", () => {
    expect(emailSchema.parse("  Maya@Example.COM ")).toBe("maya@example.com");
    expect(usernameSchema.parse(" Kestrel_7 ")).toBe("kestrel_7");
  });

  it("rejects reserved, short and malformed usernames", () => {
    for (const value of ["admin", "Me", "ab", "has space", "dash-name", "x".repeat(25)]) {
      expect(usernameSchema.safeParse(value).success).toBe(false);
    }
  });

  it("enforces password length bounds, not composition", () => {
    expect(passwordSchema.safeParse("correct horse").success).toBe(true);
    expect(passwordSchema.safeParse("short").success).toBe(false);
    expect(passwordSchema.safeParse(" ".repeat(12)).success).toBe(false);
    expect(passwordSchema.safeParse("x".repeat(129)).success).toBe(false);
  });

  it("rejects unknown keys in auth requests", () => {
    const valid = { email: "a@b.co", username: "maya", password: "long enough pass" };
    expect(registerRequestSchema.safeParse(valid).success).toBe(true);
    expect(registerRequestSchema.safeParse({ ...valid, role: "ADMIN" }).success).toBe(false);
  });

  it("does not apply the new-password policy at login", () => {
    expect(loginRequestSchema.safeParse({ identifier: "maya", password: "x" }).success).toBe(true);
  });
});

describe("profile and settings updates", () => {
  it("turns empty optional text into null and normalises the country code", () => {
    expect(
      updateProfileRequestSchema.parse({ bio: "  ", location: "", countryCode: " pk " }),
    ).toEqual({ bio: null, location: null, countryCode: "PK" });
    expect(updateProfileRequestSchema.parse({ countryCode: "" })).toEqual({ countryCode: null });
  });

  it("requires at least one known field", () => {
    expect(updateProfileRequestSchema.safeParse({}).success).toBe(false);
    const junk = updateProfileRequestSchema.safeParse({ isAdmin: true });
    expect(junk.success).toBe(false);
    expect(junk.error?.issues).toHaveLength(1);
    expect(updateUserSettingsRequestSchema.safeParse({ caretStyle: "BLOCK" }).success).toBe(true);
    expect(updateUserSettingsRequestSchema.safeParse({ defaultDurationSeconds: 4 }).success).toBe(
      false,
    );
  });

  it("validates IANA time zones", () => {
    expect(isValidTimeZone("Asia/Karachi")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
});

import { DEFAULT_PLATFORM_SETTINGS } from "@typinglab/shared";
import { describe, expect, it, vi } from "vitest";

// The real setting is shared with other test files; mock it instead of changing it.
vi.mock("./platform.service.js", () => ({
  getPlatformSettings: vi.fn(() =>
    Promise.resolve({ ...DEFAULT_PLATFORM_SETTINGS, registrationOpen: false }),
  ),
}));

const { register } = await import("../auth/auth.service.js");

describe("platform settings enforcement", () => {
  it("refuses sign-ups while registration is closed", async () => {
    await expect(
      register(
        {
          email: "closed@example.test",
          username: "closed_test",
          password: "correct horse battery",
        },
        { userAgent: null, ipAddress: null },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

import { describe, expect, it } from "vitest";

import { safeNextPath } from "./safe-redirect";

describe("safeNextPath", () => {
  it("keeps same-site relative paths", () => {
    expect(safeNextPath("/settings/typing?x=1")).toBe("/settings/typing?x=1");
  });

  it("falls back for absolute, protocol-relative and empty values", () => {
    for (const value of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "",
      null,
      undefined,
    ]) {
      expect(safeNextPath(value, "/home")).toBe("/home");
    }
  });
});

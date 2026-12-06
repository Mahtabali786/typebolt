import { describe, expect, it } from "vitest";

import { readCsrfToken } from "./csrf";

describe("readCsrfToken", () => {
  it("finds the development and __Host- prefixed cookie", () => {
    expect(readCsrfToken("a=1; tl_csrf=abc123; b=2")).toBe("abc123");
    expect(readCsrfToken("__Host-tl_csrf=xyz")).toBe("xyz");
  });

  it("ignores similarly named cookies and missing values", () => {
    expect(readCsrfToken("tl_csrf_old=nope; xtl_csrf=nope")).toBeUndefined();
    expect(readCsrfToken("")).toBeUndefined();
  });
});

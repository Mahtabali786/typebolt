import { describe, expect, it } from "vitest";

import { parseEnv } from "./env.js";

const base = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  JWT_ACCESS_SECRET: "dev-only-0123456789abcdefghijklmnopqrstuvwxyz",
};

describe("parseEnv", () => {
  it("applies defaults", () => {
    const env = parseEnv(base);
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(["http://localhost:3000"]);
    expect(env.ACCESS_TOKEN_TTL_SECONDS).toBe(900);
  });

  it("parses a comma-separated origin list", () => {
    expect(
      parseEnv({ ...base, CORS_ORIGINS: "https://a.example, https://b.example" }).CORS_ORIGINS,
    ).toEqual(["https://a.example", "https://b.example"]);
  });

  it("rejects invalid values with a readable message", () => {
    expect(() => parseEnv({ ...base, JWT_ACCESS_SECRET: "short" })).toThrow(/JWT_ACCESS_SECRET/);
    expect(() => parseEnv({ ...base, CORS_ORIGINS: "not a url" })).toThrow(/CORS_ORIGINS/);
    expect(() => parseEnv({ JWT_ACCESS_SECRET: base.JWT_ACCESS_SECRET })).toThrow(/DATABASE_URL/);
  });

  it("refuses a development secret in production", () => {
    expect(() => parseEnv({ ...base, NODE_ENV: "production" })).toThrow(/production/);
    expect(
      parseEnv({ ...base, NODE_ENV: "production", JWT_ACCESS_SECRET: "x".repeat(40) }).NODE_ENV,
    ).toBe("production");
  });
});

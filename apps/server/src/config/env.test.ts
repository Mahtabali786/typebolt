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

  describe("in production", () => {
    const production = {
      ...base,
      NODE_ENV: "production",
      JWT_ACCESS_SECRET: "x".repeat(40),
      CORS_ORIGINS: "https://typinglab.example",
    };

    it("accepts a secure configuration", () => {
      const env = parseEnv(production);
      expect(env.COOKIE_SECURE).toBe(true);
      expect(env.APP_URL).toBe("https://typinglab.example");
    });

    it("refuses a development secret", () => {
      expect(() => parseEnv({ ...production, JWT_ACCESS_SECRET: base.JWT_ACCESS_SECRET })).toThrow(
        /development secret/,
      );
    });

    it("refuses insecure cookies and plain-HTTP origins", () => {
      expect(() => parseEnv({ ...production, COOKIE_SECURE: "false" })).toThrow(/COOKIE_SECURE/);
      expect(() => parseEnv({ ...production, CORS_ORIGINS: "http://typinglab.example" })).toThrow(
        /CORS_ORIGINS: must use https/,
      );
      expect(() => parseEnv({ ...production, APP_URL: "http://typinglab.example" })).toThrow(
        /APP_URL/,
      );
    });
  });

  it("treats empty values as unset", () => {
    const env = parseEnv({ ...base, SMTP_URL: "", ANTHROPIC_API_KEY: "", PORT: "" });
    expect(env.SMTP_URL).toBeUndefined();
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(env.PORT).toBe(4000);
  });

  it("accepts only redis:// or rediss:// for REDIS_URL", () => {
    expect(parseEnv({ ...base, REDIS_URL: "redis://localhost:6379" }).REDIS_URL).toBe(
      "redis://localhost:6379",
    );
    expect(() => parseEnv({ ...base, REDIS_URL: "http://localhost:6379" })).toThrow(/REDIS_URL/);
  });
});

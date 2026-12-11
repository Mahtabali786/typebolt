import { existsSync } from "node:fs";

import { z } from "zod";

// Node ≥ 20.12 loads .env files natively; no dotenv dependency needed.
if (existsSync(".env")) process.loadEnvFile(".env");

const DEV_SECRET_PREFIX = "dev-only-";

const originList = z
  .string()
  .transform((value) =>
    value
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.url()).min(1));

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().default("0.0.0.0"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),

    /** Browser origins allowed to call the API and open sockets (comma-separated). */
    CORS_ORIGINS: originList.default(["http://localhost:3000"]),
    /** Number of reverse proxies in front of the API (Next.js dev proxy, load balancer). */
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),

    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),

    JWT_ACCESS_SECRET: z.string().min(32, "must be at least 32 characters"),
    /**
     * On shutdown, how long races under way may run on before the process stops (new races
     * are refused meanwhile). Keep the container's stop grace period longer than this.
     */
    SHUTDOWN_DRAIN_MS: z.coerce.number().int().min(0).max(600_000).default(150_000),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
    /**
     * Optional Redis. When set, rate-limit counters live in Redis, so they are shared by
     * every API process and survive restarts (docs/DEPLOYMENT.md §4).
     */
    REDIS_URL: z.url({ protocol: /^rediss?$/ }).optional(),
    /** Maximum JSON body size, in bytes-format accepted by body-parser ("100kb"). */
    BODY_LIMIT: z
      .string()
      .regex(/^\d+(b|kb|mb)$/i)
      .default("100kb"),

    /** Public URL of the web app, used to build links in emails. Defaults to the first CORS origin. */
    APP_URL: z.url().optional(),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    /**
     * Cookie `Secure` flag. Defaults to on in production. Must be on for SameSite=None.
     * When on, cookies use the __Host- / __Secure- prefixes, which browsers only accept over HTTPS.
     */
    COOKIE_SECURE: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    /** "lax" suits the same-site deployment (web proxies /api); "none" only for cross-site APIs. */
    COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
    /**
     * Outgoing mail (verification, password reset), e.g. smtps://user:pass@smtp.example.com.
     * Without it, development prints emails to the log and production sends none.
     */
    SMTP_URL: z.url({ protocol: /^smtps?$/ }).optional(),
    MAIL_FROM: z.string().min(3).default("TypeBolt <no-reply@localhost>"),
    /** Directory for user uploads (avatars) when using local file storage. */
    UPLOAD_DIR: z.string().min(1).default("uploads"),

    /**
     * Optional AI typing coach. "none" keeps the built-in rules coach only; the platform
     * works fully without any AI provider or key.
     */
    AI_COACH_PROVIDER: z.enum(["none", "anthropic"]).default("none"),
    /** Server-side only; never sent to the browser. Falls back to `ant auth login` locally. */
    ANTHROPIC_API_KEY: z.string().min(1).optional(),
    AI_COACH_MODEL: z.string().min(1).default("claude-opus-5-5"),
    AI_COACH_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(45_000),
    /** AI reports per user per rolling 24 hours (rules-based reports are unlimited). */
    AI_COACH_DAILY_LIMIT: z.coerce.number().int().min(0).max(100).default(3),

    /**
     * Sign-in with Google, GitHub and Microsoft (OAuth 2.0). Each provider is on when both its
     * client ID and secret are set; its redirect URI is
     * {APP_URL}/api/v1/auth/oauth/{google|github|microsoft}/callback (docs/DEPLOYMENT.md).
     */
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    GITHUB_CLIENT_ID: z.string().min(1).optional(),
    GITHUB_CLIENT_SECRET: z.string().min(1).optional(),
    MICROSOFT_CLIENT_ID: z.string().min(1).optional(),
    MICROSOFT_CLIENT_SECRET: z.string().min(1).optional(),
    /** "common" (personal and work accounts), "consumers", "organizations" or a tenant ID. */
    MICROSOFT_TENANT: z.string().min(1).default("common"),
  })
  .transform((value) => ({
    ...value,
    APP_URL: value.APP_URL ?? value.CORS_ORIGINS[0] ?? "http://localhost:3000",
    COOKIE_SECURE: value.COOKIE_SECURE ?? value.NODE_ENV === "production",
  }))
  .superRefine((value, ctx) => {
    if (value.COOKIE_SAME_SITE === "none" && !value.COOKIE_SECURE) {
      ctx.addIssue({
        code: "custom",
        path: ["COOKIE_SAME_SITE"],
        message: "SameSite=None requires COOKIE_SECURE=true",
      });
    }
    if (value.NODE_ENV === "production") {
      if (!value.COOKIE_SECURE) {
        ctx.addIssue({
          code: "custom",
          path: ["COOKIE_SECURE"],
          message: "production cookies must be Secure (serve the site over HTTPS)",
        });
      }
      for (const [key, urls] of [
        ["CORS_ORIGINS", value.CORS_ORIGINS],
        ["APP_URL", [value.APP_URL]],
      ] as const) {
        if (urls.some((url) => !url.startsWith("https://"))) {
          ctx.addIssue({ code: "custom", path: [key], message: "must use https:// in production" });
        }
      }
    }
    if (value.NODE_ENV === "production" && value.JWT_ACCESS_SECRET.startsWith(DEV_SECRET_PREFIX)) {
      ctx.addIssue({
        code: "custom",
        path: ["JWT_ACCESS_SECRET"],
        message: "development secret must not be used in production",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Exported for tests; the app uses the validated `env` singleton below. */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  // An empty value means "not set" (Docker Compose passes unset optional variables as "").
  const defined = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const result = envSchema.safeParse(defined);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}\nSee apps/server/.env.example.`);
  }
  return result.data;
}

export const env = parseEnv(process.env);
export const isProduction = env.NODE_ENV === "production";

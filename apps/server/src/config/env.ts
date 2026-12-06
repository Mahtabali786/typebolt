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
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
    /** Maximum JSON body size, in bytes-format accepted by body-parser ("100kb"). */
    BODY_LIMIT: z
      .string()
      .regex(/^\d+(b|kb|mb)$/i)
      .default("100kb"),
  })
  .superRefine((value, ctx) => {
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
  const result = envSchema.safeParse(source);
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

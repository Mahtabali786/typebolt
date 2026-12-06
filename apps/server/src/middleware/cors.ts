import { CSRF_HEADER } from "@typinglab/shared";
import cors from "cors";

import { env } from "../config/env.js";
import { REQUEST_ID_HEADER } from "./request-context.js";

const allowedOrigins = new Set(env.CORS_ORIGINS);

/**
 * Credentialed CORS for the web app's origins only. Requests without an Origin header
 * (same-origin via the Next.js proxy, server-to-server, curl) are not CORS requests and pass.
 * Disallowed origins simply receive no CORS headers, so the browser blocks the response.
 */
export const corsMiddleware = cors({
  origin: (origin, callback) => {
    callback(null, origin === undefined || allowedOrigins.has(origin));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization", REQUEST_ID_HEADER, CSRF_HEADER],
  exposedHeaders: [REQUEST_ID_HEADER, "RateLimit", "RateLimit-Policy", "Retry-After"],
  maxAge: 600,
});

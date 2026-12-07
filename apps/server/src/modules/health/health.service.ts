import type { HealthResponse } from "@typinglab/shared";

import { APP_VERSION, STARTED_AT } from "../../config/app-info.js";
import { isDatabaseReachable } from "../../services/database.js";
import { redisStatus } from "../../services/redis.js";

/**
 * Dependency status. The database is required; Redis is optional (when it is down, rate
 * limits fall back to letting requests through), so it makes the service "degraded" but
 * still ready to serve.
 */
export async function getHealth(): Promise<HealthResponse> {
  const [databaseUp, redis] = await Promise.all([isDatabaseReachable(), redisStatus()]);
  return {
    status: databaseUp && redis !== "down" ? "ok" : "degraded",
    version: APP_VERSION,
    uptimeSeconds: Math.round((Date.now() - STARTED_AT) / 1000),
    timestamp: new Date().toISOString(),
    services: { database: databaseUp ? "up" : "down", redis },
  };
}

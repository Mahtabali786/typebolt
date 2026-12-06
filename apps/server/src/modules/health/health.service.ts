import type { HealthResponse } from "@typinglab/shared";

import { APP_VERSION, STARTED_AT } from "../../config/app-info.js";
import { isDatabaseReachable } from "../../services/database.js";

export async function getHealth(): Promise<HealthResponse> {
  const databaseUp = await isDatabaseReachable();
  return {
    status: databaseUp ? "ok" : "degraded",
    version: APP_VERSION,
    uptimeSeconds: Math.round((Date.now() - STARTED_AT) / 1000),
    timestamp: new Date().toISOString(),
    services: { database: databaseUp ? "up" : "down" },
  };
}

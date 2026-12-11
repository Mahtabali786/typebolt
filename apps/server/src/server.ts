import { createServer } from "node:http";

import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./services/database.js";
import { closeRedis } from "./services/redis.js";
import { syncAchievementCatalogue } from "./modules/achievements/achievements.engine.js";
import { raceRepository } from "./modules/race/race.repository.js";
import { createSocketServer } from "./sockets/index.js";
import { logger } from "./utils/logger.js";

const httpServer = createServer(createApp());
const sockets = createSocketServer(httpServer);

// Live rooms are in memory: records left open by a previous process can never finish.
void raceRepository
  .cancelOrphaned(new Date())
  .then((count) => {
    if (count > 0) logger.info("Closed race rooms left open by a previous run", { count });
  })
  .catch((error: unknown) => {
    logger.error("Could not close orphaned race rooms", { error: String(error) });
  });

// The achievement catalogue is code (packages/shared); keep its table in step with it.
void syncAchievementCatalogue().catch((error: unknown) => {
  logger.error("Could not sync the achievement catalogue", { error: String(error) });
});

// Bound slow or stalled clients (slowloris) and outlive typical load-balancer idle timeouts.
httpServer.requestTimeout = 30_000;
httpServer.headersTimeout = 15_000;
httpServer.keepAliveTimeout = 65_000;

httpServer.listen(env.PORT, env.HOST, () => {
  logger.info(`TypeBolt server listening on http://localhost:${env.PORT}`, {
    env: env.NODE_ENV,
  });
});

let shuttingDown = false;

/**
 * A deploy or a stop (`drain`): races under way finish first. New races and searches are
 * refused and everyone is told; the HTTP server keeps running, because race results arrive
 * through it. After a crash there is no waiting: the process state can't be trusted.
 */
async function shutdown(signal: string, drain = true): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  const drainMs = drain ? env.SHUTDOWN_DRAIN_MS : 0;
  logger.info(`${signal} received, shutting down`, { drainMs });

  const forceExit = setTimeout(() => process.exit(1), drainMs + 10_000);
  forceExit.unref();

  if (drainMs > 0) {
    await sockets.drain(drainMs).catch((error: unknown) => {
      logger.error("Draining races failed", { error: String(error) });
    });
  }
  // Cancels anything still open, then closes Socket.IO and the underlying HTTP server.
  await sockets.close();
  await prisma.$disconnect();
  await closeRedis().catch(() => undefined);
  process.exit(process.exitCode ?? 0);
}

// A stop (SIGTERM, as Docker sends) drains races first; Ctrl+C in development doesn't wait.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void shutdown(signal, signal === "SIGTERM" || env.NODE_ENV === "production");
  });
}

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", { reason: String(reason) });
});

// A bug that escapes every handler leaves the process in an unknown state: record it, close
// what can be closed (live rooms are cancelled) and exit non-zero so the supervisor
// (Docker's restart policy) starts a clean process.
process.on("uncaughtException", (error) => {
  logger.error("Uncaught exception, restarting", { error: error.stack ?? error.message });
  process.exitCode = 1;
  void shutdown("uncaughtException", false);
});

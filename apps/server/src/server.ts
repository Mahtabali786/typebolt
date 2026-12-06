import { createServer } from "node:http";

import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./services/database.js";
import { createSocketServer } from "./sockets/index.js";
import { logger } from "./utils/logger.js";

const httpServer = createServer(createApp());
const io = createSocketServer(httpServer);

// Bound slow or stalled clients (slowloris) and outlive typical load-balancer idle timeouts.
httpServer.requestTimeout = 30_000;
httpServer.headersTimeout = 15_000;
httpServer.keepAliveTimeout = 65_000;

httpServer.listen(env.PORT, env.HOST, () => {
  logger.info(`TypingLab server listening on http://localhost:${env.PORT}`, {
    env: env.NODE_ENV,
  });
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down`);

  const forceExit = setTimeout(() => process.exit(1), 10_000);
  forceExit.unref();

  // io.close() also closes the underlying HTTP server.
  await io.close();
  await prisma.$disconnect();
  process.exit(0);
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => void shutdown(signal));
}

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", { reason: String(reason) });
});

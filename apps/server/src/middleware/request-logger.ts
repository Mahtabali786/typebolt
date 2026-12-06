import type { RequestHandler } from "express";

import { logger } from "../utils/logger.js";

/** Logs one line per completed request; 4xx as warn, 5xx as error. */
export const requestLogger: RequestHandler = (req, res, next) => {
  const startedAt = performance.now();
  res.on("finish", () => {
    const durationMs = Math.round(performance.now() - startedAt);
    const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "debug";
    logger[level](`${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms`, {
      requestId: req.id,
      ...(req.auth && { userId: req.auth.userId }),
    });
  });
  next();
};

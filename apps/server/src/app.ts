import { API_PREFIX } from "@typinglab/shared";
import express, { type Express } from "express";
import helmet from "helmet";

import { env } from "./config/env.js";
import { corsMiddleware } from "./middleware/cors.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFound } from "./middleware/not-found.js";
import { requestContext } from "./middleware/request-context.js";
import { requestLogger } from "./middleware/request-logger.js";
import { createApiRouter } from "./routes.js";

/** Builds the Express application without binding a port, so tests can mount it freely. */
export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY);

  app.use(requestContext);
  app.use(requestLogger);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
  app.use(corsMiddleware);
  app.use(express.json({ limit: env.BODY_LIMIT }));

  app.use(API_PREFIX, createApiRouter());
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

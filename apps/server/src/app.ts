import { API_PREFIX } from "@typinglab/shared";
import express, { Router, type Express } from "express";
import helmet from "helmet";

import { errorHandler } from "./middleware/error-handler.js";
import { notFound } from "./middleware/not-found.js";
import { requestLogger } from "./middleware/request-logger.js";
import { healthRoutes } from "./modules/health/health.routes.js";
import { typingRoutes } from "./modules/typing/typing.routes.js";

/** Builds the Express application without binding a port, so tests can mount it freely. */
export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  // Behind the Next.js dev proxy / a production load balancer.
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(express.json({ limit: "256kb" }));
  app.use(requestLogger);

  const api = Router();
  api.use("/health", healthRoutes);
  api.use("/typing", typingRoutes);

  app.use(API_PREFIX, api);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

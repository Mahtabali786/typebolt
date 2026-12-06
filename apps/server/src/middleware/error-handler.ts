import type { ApiErrorBody } from "@typinglab/shared";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import { isProduction } from "../config/env.js";
import { HttpError } from "../utils/http-error.js";
import { logger } from "../utils/logger.js";

/** Converts any thrown error into the shared `ApiErrorBody` shape. Must be registered last. */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  let status: number;
  let body: ApiErrorBody;

  if (error instanceof HttpError) {
    status = error.status;
    body = { error: { code: error.code, message: error.message, details: error.details } };
  } else if (error instanceof ZodError) {
    status = 422;
    body = {
      error: {
        code: "VALIDATION_FAILED",
        message: "Request validation failed",
        details: error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
      },
    };
  } else if (isBodyParserError(error)) {
    status = 400;
    body = { error: { code: "BAD_REQUEST", message: "Malformed request body" } };
  } else {
    status = 500;
    logger.error("Unhandled error", {
      method: req.method,
      path: req.originalUrl,
      error: error instanceof Error ? (error.stack ?? error.message) : String(error),
    });
    body = {
      error: {
        code: "INTERNAL_ERROR",
        message: isProduction ? "Something went wrong" : String(error),
      },
    };
  }

  res.status(status).json(body);
};

function isBodyParserError(error: unknown): boolean {
  return error instanceof SyntaxError && "type" in error && error.type === "entity.parse.failed";
}

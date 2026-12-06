import type { ApiErrorBody, ErrorCode } from "@typinglab/shared";
import type { ErrorRequestHandler } from "express";

import { isProduction } from "../config/env.js";
import { HttpError } from "../utils/http-error.js";
import { logger } from "../utils/logger.js";

/** Errors raised by body-parser / http-errors carry a 4xx `status` and an `expose` flag. */
interface ClientHttpError {
  status: number;
  expose: boolean;
  type?: string;
  message: string;
}

function isClientHttpError(error: unknown): error is ClientHttpError {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500 &&
    "expose" in error &&
    error.expose === true
  );
}

function fromClientHttpError(error: ClientHttpError): HttpError {
  if (error.type === "entity.too.large") {
    return new HttpError("PAYLOAD_TOO_LARGE", "Request body is too large");
  }
  if (error.type === "entity.parse.failed") {
    return new HttpError("BAD_REQUEST", "Malformed JSON body");
  }
  return new HttpError("BAD_REQUEST", error.message);
}

/**
 * Converts any thrown error into the shared `ApiErrorBody` shape. Registered last.
 * Request validation errors arrive as HttpError(VALIDATION_FAILED) from the route handler;
 * any other error (including a stray ZodError) is a server bug and becomes a 500.
 */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  const httpError =
    error instanceof HttpError
      ? error
      : isClientHttpError(error)
        ? fromClientHttpError(error)
        : undefined;

  if (!httpError) {
    logger.error("Unhandled error", {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      error: error instanceof Error ? (error.stack ?? error.message) : String(error),
    });
  }

  const code: ErrorCode = httpError?.code ?? "INTERNAL_ERROR";
  const body: ApiErrorBody = {
    error: {
      code,
      message:
        httpError?.message ??
        (isProduction ? "Something went wrong" : error instanceof Error ? error.message : "Error"),
      ...(httpError?.details !== undefined && { details: httpError.details }),
      requestId: req.id,
    },
  };

  if (res.headersSent) {
    res.end();
    return;
  }
  res.status(httpError?.status ?? 500).json(body);
};

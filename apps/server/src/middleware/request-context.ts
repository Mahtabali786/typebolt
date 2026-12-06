import { randomUUID } from "node:crypto";

import type { RequestHandler } from "express";

export const REQUEST_ID_HEADER = "X-Request-Id";

/** Accept a caller-supplied id only if it is short and safe to echo into logs and headers. */
const SAFE_REQUEST_ID = /^[\w.:-]{8,64}$/;

/** Assigns `req.id` and echoes it in the response so clients and logs can be correlated. */
export const requestContext: RequestHandler = (req, res, next) => {
  const incoming = req.get(REQUEST_ID_HEADER);
  req.id = incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader(REQUEST_ID_HEADER, req.id);
  next();
};

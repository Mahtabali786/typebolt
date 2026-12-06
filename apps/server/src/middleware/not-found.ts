import type { RequestHandler } from "express";

import { HttpError } from "../utils/http-error.js";

export const notFound: RequestHandler = (req) => {
  throw new HttpError("NOT_FOUND", `Route ${req.method} ${req.path} does not exist`);
};

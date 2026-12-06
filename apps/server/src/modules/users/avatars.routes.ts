import { join } from "node:path";

import { Router, type RequestHandler } from "express";

import { storage } from "../../services/storage.js";
import { HttpError } from "../../utils/http-error.js";
import { AVATAR_FILE_PATTERN, CONTENT_TYPE_BY_EXTENSION } from "./users.avatar.js";

const ONE_YEAR_SECONDS = 31_536_000;

/**
 * Serves stored avatars. Names are validated against the server-generated pattern (no path
 * traversal); files are immutable (a new upload gets a new name), so they cache for a year.
 * `nosniff` + a strict CSP stop a browser from ever treating one as a document.
 */
const serveAvatar: RequestHandler = (req, res, next) => {
  const param = req.params.file;
  const file = typeof param === "string" ? param : "";
  const extension = file.split(".").pop() ?? "";
  if (!AVATAR_FILE_PATTERN.test(file)) {
    next(HttpError.notFound("Avatar"));
    return;
  }
  res.sendFile(
    join("avatars", file),
    {
      root: storage.root,
      headers: {
        "Content-Type": CONTENT_TYPE_BY_EXTENSION[extension] ?? "application/octet-stream",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": `public, max-age=${ONE_YEAR_SECONDS}, immutable`,
      },
    },
    (error) => {
      if (error) next(HttpError.notFound("Avatar"));
    },
  );
};

export const avatarsRoutes = Router().get("/:file", serveAvatar);

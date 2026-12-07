import { Router } from "express";

import { handle } from "../../utils/http/handler.js";
import { getPlatformSettings } from "./platform.service.js";

/** Mounted at /platform: the public settings every page needs (announcement, switches). */
export const platformRoutes = Router().get(
  "/",
  handle({}, () => getPlatformSettings()),
);

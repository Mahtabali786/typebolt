import { Router } from "express";

import { cacheAtEdge } from "../../utils/http/edge-cache.js";
import { handle } from "../../utils/http/handler.js";
import { getPlatformSettings } from "./platform.service.js";

/** Mounted at /platform: the public settings every page needs (announcement, switches). */
export const platformRoutes = Router().get(
  "/",
  handle({}, async ({ res }) => {
    const settings = await getPlatformSettings();
    cacheAtEdge(res, 30, 3600);
    return settings;
  }),
);

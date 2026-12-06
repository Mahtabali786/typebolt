import type { RequestHandler } from "express";

import { getHealth } from "./health.service.js";

export const healthController = {
  /** Always 200 so the web app can render a degraded state; `status` carries the verdict. */
  get: (async (_req, res) => {
    res.set("Cache-Control", "no-store").json(await getHealth());
  }) satisfies RequestHandler,
};

import type { RequestHandler } from "express";

import { handle } from "../../utils/http/handler.js";
import { getHealth } from "./health.service.js";

export const healthController = {
  /** Status for dashboards: always 200 so they can render a degraded state; `status` carries the verdict. */
  get: handle({}, async ({ res }) => {
    res.set("Cache-Control", "no-store");
    return getHealth();
  }),
  /**
   * Readiness for load balancers and container health checks: 503 while the database is
   * unreachable, so traffic is held back from an instance that can't serve it.
   */
  ready: (async (_req, res) => {
    const health = await getHealth();
    res
      .status(health.services.database === "up" ? 200 : 503)
      .set("Cache-Control", "no-store")
      .json({ data: health });
  }) satisfies RequestHandler,
  /** Liveness: the process is up and serving requests (no dependency checks). */
  live: handle({}, () => ({ status: "ok" as const })),
};

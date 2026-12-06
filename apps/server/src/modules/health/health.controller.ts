import { handle } from "../../utils/http/handler.js";
import { getHealth } from "./health.service.js";

export const healthController = {
  /** Readiness: always 200 so dashboards can render a degraded state; `status` carries the verdict. */
  get: handle({}, async ({ res }) => {
    res.set("Cache-Control", "no-store");
    return getHealth();
  }),
  /** Liveness: the process is up and serving requests (no dependency checks). */
  live: handle({}, () => ({ status: "ok" as const })),
};

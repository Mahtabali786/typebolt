import { z } from "zod";

export const serviceStatusSchema = z.enum(["up", "down"]);
export type ServiceStatus = z.infer<typeof serviceStatusSchema>;

export const healthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  version: z.string(),
  uptimeSeconds: z.number().nonnegative(),
  timestamp: z.iso.datetime(),
  services: z.object({
    database: serviceStatusSchema,
    /** Optional: "disabled" when the deployment runs without Redis. */
    redis: z.enum(["up", "down", "disabled"]),
  }),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

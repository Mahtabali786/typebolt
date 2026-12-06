import { z } from "zod";

export const ANALYTICS_RANGES = ["7d", "30d", "90d", "all"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export const analyticsSummaryQuerySchema = z.object({
  range: z.enum(ANALYTICS_RANGES).default("30d"),
});

export const analyticsSummarySchema = z.object({
  range: z.enum(ANALYTICS_RANGES),
  tests: z.number().int().nonnegative(),
  averageWpm: z.number().nullable(),
  averageAccuracy: z.number().nullable(),
  bestWpm: z.number().nullable(),
  typingSeconds: z.number().int().nonnegative(),
});
export type AnalyticsSummary = z.infer<typeof analyticsSummarySchema>;

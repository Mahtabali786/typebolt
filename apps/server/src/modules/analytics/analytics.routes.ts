import { Router } from "express";

import { analyticsController } from "./analytics.controller.js";

// Time series, key heatmap and bigram endpoints arrive with the analytics phase.
export const analyticsRoutes = Router().get("/summary", analyticsController.summary);

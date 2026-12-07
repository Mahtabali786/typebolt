import { Router } from "express";

import { requireRole } from "../../middleware/authenticate.js";
import { contentRoutes } from "../content/content.routes.js";
import { adminController } from "./admin.controller.js";

// Every admin route requires the ADMIN role.
export const adminRoutes = Router()
  .use(requireRole("ADMIN"))
  .get("/audit-logs", adminController.auditLogs)
  .use("/content", contentRoutes);

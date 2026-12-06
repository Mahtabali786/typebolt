import { Router } from "express";

import { requireRole } from "../../middleware/authenticate.js";
import { adminController } from "./admin.controller.js";

// Every admin route requires the ADMIN role; moderation endpoints arrive with the admin phase.
export const adminRoutes = Router()
  .use(requireRole("ADMIN"))
  .get("/audit-logs", adminController.auditLogs);

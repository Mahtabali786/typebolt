import { auditLogQuerySchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { listAuditLogs } from "./admin.service.js";

export const adminController = {
  auditLogs: handle({ query: auditLogQuerySchema, auth: "required" }, ({ query }) =>
    listAuditLogs(query),
  ),
};

import { handle } from "../../utils/http/handler.js";
import { getReport, refreshReport } from "./coach.service.js";

export const coachController = {
  report: handle({ auth: "required" }, ({ auth }) => getReport(auth.userId)),
  refresh: handle({ auth: "required" }, ({ auth }) => refreshReport(auth.userId)),
};

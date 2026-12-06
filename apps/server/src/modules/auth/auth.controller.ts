import { handle } from "../../utils/http/handler.js";
import { getSession } from "./auth.service.js";

export const authController = {
  session: handle({ auth: "optional" }, ({ auth }) => getSession(auth)),
};

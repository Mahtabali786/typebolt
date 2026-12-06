import { handle } from "../../utils/http/handler.js";
import { listAchievements, listUserAchievements } from "./achievements.service.js";

export const achievementsController = {
  list: handle({}, () => listAchievements()),
  mine: handle({ auth: "required" }, ({ auth }) => listUserAchievements(auth.userId)),
};

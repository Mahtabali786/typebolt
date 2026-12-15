import { showcaseSchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import {
  getProgression,
  listAchievements,
  listUserAchievements,
  saveShowcase,
} from "./achievements.service.js";

export const achievementsController = {
  list: handle({}, () => listAchievements()),
  mine: handle({ auth: "required" }, ({ auth }) => listUserAchievements(auth.userId)),
  progression: handle({ auth: "required" }, ({ auth }) => getProgression(auth.userId)),
  showcase: handle({ body: showcaseSchema, auth: "required" }, ({ body, auth }) =>
    saveShowcase(auth.userId, body),
  ),
};

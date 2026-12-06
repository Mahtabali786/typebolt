import { exercisesQuerySchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { listExercises } from "./practice.service.js";

export const practiceController = {
  listExercises: handle({ query: exercisesQuerySchema }, ({ query }) => listExercises(query)),
};

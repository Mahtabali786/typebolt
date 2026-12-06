import type { Exercise, ExercisesQuery } from "@typinglab/shared";

import { toPage } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { practiceRepository } from "./practice.repository.js";

export async function listExercises(query: ExercisesQuery): Promise<Page<Exercise>> {
  const [exercises, total] = await practiceRepository.listExercises(query);
  return toPage(exercises, total, query);
}

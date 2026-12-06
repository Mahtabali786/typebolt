import { courseParamsSchema, coursesQuerySchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { getCourse, listCourses } from "./lessons.service.js";

export const lessonsController = {
  listCourses: handle({ query: coursesQuerySchema }, ({ query }) => listCourses(query)),
  getCourse: handle({ params: courseParamsSchema }, ({ params }) => getCourse(params.slug)),
};

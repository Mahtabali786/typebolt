import { Router, type RequestHandler } from "express";

import { contentController } from "./content.controller.js";

type Actions = Record<"list" | "get" | "create" | "update" | "remove", RequestHandler>;

const crud = (actions: Actions) =>
  Router()
    .get("/", actions.list)
    .post("/", actions.create)
    .get("/:id", actions.get)
    .patch("/:id", actions.update)
    .delete("/:id", actions.remove);

const { languages } = contentController;

// Mounted at /admin/content, behind the admin router's ADMIN role check.
export const contentRoutes = Router()
  .use(
    "/languages",
    Router()
      .get("/", languages.list)
      .post("/", languages.create)
      .patch("/:code", languages.update)
      .delete("/:code", languages.remove),
  )
  .use("/word-sets", crud(contentController.wordSets))
  .use("/passages", crud(contentController.passages))
  .use("/courses", crud(contentController.courses))
  .use("/lessons", crud(contentController.lessons))
  .use("/exams", crud(contentController.exams));

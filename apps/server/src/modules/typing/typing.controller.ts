import { wordsQuerySchema } from "@typinglab/shared";
import type { RequestHandler } from "express";

import { generateWords } from "./typing.service.js";

export const typingController = {
  getWords: ((req, res) => {
    const query = wordsQuerySchema.parse(req.query);
    res.json(generateWords(query));
  }) satisfies RequestHandler,
};

import { attemptsQuerySchema, wordsQuerySchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { generateWords, listAttempts } from "./typing.service.js";

export const typingController = {
  getWords: handle({ query: wordsQuerySchema }, ({ query }) => generateWords(query)),
  listAttempts: handle({ query: attemptsQuerySchema, auth: "required" }, ({ query, auth }) =>
    listAttempts(auth.userId, query),
  ),
};

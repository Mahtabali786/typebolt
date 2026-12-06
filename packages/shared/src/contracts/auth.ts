import { z } from "zod";

import { USER_ROLES } from "../constants/enums.js";

export const sessionUserSchema = z.object({
  id: z.uuid(),
  role: z.enum(USER_ROLES),
});

export const authSessionSchema = z.object({
  authenticated: z.boolean(),
  user: sessionUserSchema.nullable(),
});
export type AuthSession = z.infer<typeof authSessionSchema>;

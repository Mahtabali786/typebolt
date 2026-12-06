import { z } from "zod";

import { PROFILE_VISIBILITIES, USER_ROLES } from "../constants/enums.js";
import { isoDateTime } from "./api.js";

export const usernameParamsSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[a-z0-9_]+$/i, "Usernames contain letters, digits and underscores")
    .transform((value) => value.toLowerCase()),
});

export const currentUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  username: z.string(),
  role: z.enum(USER_ROLES),
  emailVerified: z.boolean(),
  createdAt: isoDateTime,
  profile: z
    .object({
      displayName: z.string(),
      avatarUrl: z.string().nullable(),
      countryCode: z.string().nullable(),
      visibility: z.enum(PROFILE_VISIBILITIES),
      xp: z.number().int(),
    })
    .nullable(),
});
export type CurrentUser = z.infer<typeof currentUserSchema>;

export const publicProfileSchema = z.object({
  username: z.string(),
  displayName: z.string(),
  bio: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  countryCode: z.string().nullable(),
  location: z.string().nullable(),
  xp: z.number().int(),
  joinedAt: isoDateTime,
});
export type PublicProfile = z.infer<typeof publicProfileSchema>;

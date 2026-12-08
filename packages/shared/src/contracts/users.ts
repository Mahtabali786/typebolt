import { z } from "zod";

import {
  BIO_MAX,
  DISPLAY_NAME_MAX,
  KEYBOARD_LAYOUTS,
  LOCATION_MAX,
  SUPPORTED_LOCALES,
} from "../constants/account.js";
import {
  BOARD_MODES,
  CARET_STYLES,
  PROFILE_VISIBILITIES,
  TEST_MODES,
  THEME_PREFERENCES,
  USER_ROLES,
} from "../constants/enums.js";
import { CUSTOM_DURATION_LIMITS_SECONDS, LANGUAGE_CODES } from "../constants/typing.js";
import { isoDateTime } from "./api.js";
import { typingDisplayPatchSchema, typingDisplaySchema } from "./typing-display.js";

export const usernameParamsSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[a-z0-9_]+$/i, "Usernames contain letters, digits and underscores")
    .transform((value) => value.toLowerCase()),
});

/** Optional text field: trimmed, empty string clears it (stored as null). */
function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max, `At most ${max} characters`)
    .transform((value) => (value === "" ? null : value))
    .nullable();
}

/** Rejects `{}` so PATCH requests always change something. */
function atLeastOneField<T extends z.ZodObject>(schema: T) {
  return schema.refine((value) => Object.keys(value).length > 0, {
    error: "Provide at least one field",
    // Only meaningful once the object is otherwise valid (avoids a duplicate issue for `{ junk }`).
    when: (payload) => payload.issues.length === 0,
  });
}

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

// --- Current account ---------------------------------------------------------------------

export const profileSchema = z.object({
  displayName: z.string(),
  bio: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  countryCode: z.string().nullable(),
  location: z.string().nullable(),
  visibility: z.enum(PROFILE_VISIBILITIES),
  xp: z.number().int(),
});
export type Profile = z.infer<typeof profileSchema>;

/** Private: only ever returned to the account owner. */
export const currentUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  username: z.string(),
  role: z.enum(USER_ROLES),
  emailVerified: z.boolean(),
  hasPassword: z.boolean(),
  createdAt: isoDateTime,
  profile: profileSchema,
});
export type CurrentUser = z.infer<typeof currentUserSchema>;

export const updateProfileRequestSchema = atLeastOneField(
  z.strictObject({
    displayName: z
      .string()
      .trim()
      .min(1, "Display name is required")
      .max(DISPLAY_NAME_MAX, `At most ${DISPLAY_NAME_MAX} characters`)
      .optional(),
    bio: optionalText(BIO_MAX).optional(),
    location: optionalText(LOCATION_MAX).optional(),
    /** ISO 3166-1 alpha-2; an empty string clears it. */
    countryCode: z
      .string()
      .trim()
      .toUpperCase()
      .transform((value) => (value === "" ? null : value))
      .pipe(
        z
          .string()
          .regex(/^[A-Z]{2}$/, "Use a two-letter country code, e.g. PK")
          .nullable(),
      )
      .nullable()
      .optional(),
    visibility: z.enum(PROFILE_VISIBILITIES).optional(),
  }),
);
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;

// --- Typing & keyboard settings -----------------------------------------------------------

export const userSettingsSchema = z.object({
  defaultMode: z.enum(TEST_MODES),
  defaultDurationSeconds: z
    .number()
    .int()
    .min(CUSTOM_DURATION_LIMITS_SECONDS.min)
    .max(CUSTOM_DURATION_LIMITS_SECONDS.max),
  defaultLanguageCode: z.enum(LANGUAGE_CODES),
  quickRestart: z.boolean(),
  stopOnError: z.boolean(),
  hideUiWhileTyping: z.boolean(),
  caretStyle: z.enum(CARET_STYLES),
  smoothCaret: z.boolean(),
  keyboardLayout: z.enum(KEYBOARD_LAYOUTS),
  boardMode: z.enum(BOARD_MODES),
  soundOnKeypress: z.boolean(),
  /** Look and motion of the typing test (see typing-display.ts). */
  display: typingDisplaySchema,
});
export type UserSettings = z.infer<typeof userSettingsSchema>;

/** `display` is a partial change, merged into the stored document. */
export const updateUserSettingsRequestSchema = atLeastOneField(
  userSettingsSchema
    .omit({ display: true })
    .partial()
    .extend({ display: typingDisplayPatchSchema.optional() })
    .strict(),
);
export type UpdateUserSettingsRequest = z.infer<typeof updateUserSettingsRequestSchema>;

// --- Preferences (appearance, notifications, privacy) -------------------------------------

export const userPreferencesSchema = z.object({
  theme: z.enum(THEME_PREFERENCES),
  locale: z.enum(SUPPORTED_LOCALES),
  timeZone: z.string().refine(isValidTimeZone, "Unknown time zone"),
  emailProductUpdates: z.boolean(),
  emailWeeklySummary: z.boolean(),
  notifyFriendRequests: z.boolean(),
  notifyRaceInvites: z.boolean(),
  showOnLeaderboards: z.boolean(),
  allowFriendRequests: z.boolean(),
});
export type UserPreferences = z.infer<typeof userPreferencesSchema>;

export const updateUserPreferencesRequestSchema = atLeastOneField(
  userPreferencesSchema.partial().strict(),
);
export type UpdateUserPreferencesRequest = z.infer<typeof updateUserPreferencesRequestSchema>;

// --- Public profile -----------------------------------------------------------------------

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

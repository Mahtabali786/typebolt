/** Account rules shared by the API (validation) and the web app (forms, hints). */

export const USERNAME_RULES = { min: 3, max: 24, pattern: /^[a-z0-9_]+$/ } as const;

/** NIST SP 800-63B: favour length over composition rules; cap length to bound hashing cost. */
export const PASSWORD_RULES = { min: 10, max: 128 } as const;

export const DISPLAY_NAME_MAX = 40;
export const BIO_MAX = 280;
export const LOCATION_MAX = 80;

/** Handles that would collide with routes or impersonate staff. */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "admin",
  "administrator",
  "api",
  "auth",
  "me",
  "mod",
  "moderator",
  "root",
  "settings",
  "staff",
  "support",
  "system",
  "typinglab",
]);

export const KEYBOARD_LAYOUTS = [
  "qwerty-us",
  "qwerty-uk",
  "qwertz-de",
  "azerty-fr",
  "dvorak",
  "colemak",
] as const;
export type KeyboardLayout = (typeof KEYBOARD_LAYOUTS)[number];

export const SUPPORTED_LOCALES = ["en", "ur"] as const;

export const AVATAR_MAX_BYTES = 1024 * 1024;
export const AVATAR_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type AvatarMimeType = (typeof AVATAR_MIME_TYPES)[number];

/** Header the web client echoes from the CSRF cookie on state-changing requests. */
export const CSRF_HEADER = "X-CSRF-Token";
/** CSRF cookie names: `__Host-` prefixed when served over HTTPS (production). */
export const CSRF_COOKIE_NAMES = ["__Host-tl_csrf", "tl_csrf"] as const;

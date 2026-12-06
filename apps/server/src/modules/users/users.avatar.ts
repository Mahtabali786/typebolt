import { API_PREFIX, AVATAR_MIME_TYPES, type AvatarMimeType } from "@typinglab/shared";

import { storage } from "../../services/storage.js";
import { generateToken } from "../../utils/crypto.js";
import { HttpError } from "../../utils/http-error.js";
import {
  detectImageType,
  InvalidImageError,
  MIME_BY_TYPE,
  stripImageMetadata,
  type ImageType,
} from "../../utils/image.js";

const EXTENSION: Record<ImageType, string> = { png: "png", jpeg: "jpg", webp: "webp" };
const AVATAR_URL_PREFIX = `${API_PREFIX}/avatars/`;

/** Server-generated file names only: `<user uuid>-<12 random chars>.<ext>`. */
export const AVATAR_FILE_PATTERN = /^[0-9a-f-]{36}-[A-Za-z0-9_-]{12}\.(png|jpg|webp)$/;

export const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

export function isAvatarMimeType(value: string | undefined): value is AvatarMimeType {
  return (AVATAR_MIME_TYPES as readonly string[]).includes(value ?? "");
}

/**
 * Validates and stores an avatar. The declared type must match the file's real signature
 * (blocks polyglots and disguised SVG/HTML), and identifying metadata is stripped.
 * Returns the public URL.
 */
export async function storeAvatar(
  userId: string,
  declaredType: string | undefined,
  data: unknown,
): Promise<string> {
  if (!isAvatarMimeType(declaredType) || !Buffer.isBuffer(data)) {
    throw new HttpError("UNSUPPORTED_MEDIA_TYPE", "Upload a PNG, JPEG or WebP image");
  }
  const type = detectImageType(data);
  if (!type || MIME_BY_TYPE[type] !== declaredType) {
    throw new HttpError(
      "UNSUPPORTED_MEDIA_TYPE",
      "The file is not a valid PNG, JPEG or WebP image",
    );
  }

  let cleaned: Buffer;
  try {
    cleaned = stripImageMetadata(data, type);
  } catch (error) {
    if (error instanceof InvalidImageError) {
      throw new HttpError("UNSUPPORTED_MEDIA_TYPE", "The image file is damaged");
    }
    throw error;
  }

  const file = `${userId}-${generateToken().slice(0, 12)}.${EXTENSION[type]}`;
  await storage.put(`avatars/${file}`, cleaned);
  return `${AVATAR_URL_PREFIX}${file}`;
}

/** Deletes a stored avatar given its public URL; ignores URLs this server did not issue. */
export async function deleteAvatarFile(url: string | null): Promise<void> {
  if (!url?.startsWith(AVATAR_URL_PREFIX)) return;
  const file = url.slice(AVATAR_URL_PREFIX.length);
  if (AVATAR_FILE_PATTERN.test(file)) await storage.remove(`avatars/${file}`);
}

/**
 * Minimal, dependency-free image handling for avatars:
 * - detect the real format from magic bytes (never trust the declared Content-Type), and
 * - strip metadata that can identify the uploader (EXIF incl. GPS, XMP, IPTC, text chunks).
 * Pixel data is copied untouched; malformed files are rejected rather than repaired.
 */

export type ImageType = "png" | "jpeg" | "webp";

export const MIME_BY_TYPE: Record<ImageType, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export class InvalidImageError extends Error {
  constructor(message = "Image data is malformed") {
    super(message);
    this.name = "InvalidImageError";
  }
}

export function detectImageType(data: Buffer): ImageType | null {
  if (data.length >= 8 && data.subarray(0, 8).equals(PNG_SIGNATURE)) return "png";
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "jpeg";
  if (
    data.length >= 12 &&
    data.toString("ascii", 0, 4) === "RIFF" &&
    data.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

function need(condition: boolean): void {
  if (!condition) throw new InvalidImageError();
}

/** JPEG: drop APP1 (EXIF/XMP), APP13 (IPTC/Photoshop) and COM segments. */
function stripJpeg(data: Buffer): Buffer {
  const DROP = new Set([0xe1, 0xed, 0xfe]);
  const parts: Buffer[] = [data.subarray(0, 2)];
  let offset = 2;
  while (offset < data.length) {
    need(offset + 4 <= data.length && data[offset] === 0xff);
    const marker = data[offset + 1] ?? 0;
    if (marker === 0xda) {
      // Start of scan: entropy-coded data runs to the end of the file.
      parts.push(data.subarray(offset));
      return Buffer.concat(parts);
    }
    const length = data.readUInt16BE(offset + 2);
    need(length >= 2 && offset + 2 + length <= data.length);
    if (!DROP.has(marker)) parts.push(data.subarray(offset, offset + 2 + length));
    offset += 2 + length;
  }
  throw new InvalidImageError();
}

/** PNG: drop textual, EXIF and timestamp chunks. */
function stripPng(data: Buffer): Buffer {
  const DROP = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);
  const parts: Buffer[] = [PNG_SIGNATURE];
  let offset = 8;
  while (offset < data.length) {
    need(offset + 12 <= data.length);
    const length = data.readUInt32BE(offset);
    const type = data.toString("ascii", offset + 4, offset + 8);
    const end = offset + 12 + length;
    need(end <= data.length);
    if (!DROP.has(type)) parts.push(data.subarray(offset, end));
    offset = end;
    if (type === "IEND") return Buffer.concat(parts);
  }
  throw new InvalidImageError();
}

/** WebP: drop EXIF and XMP chunks and clear their flags in the VP8X header. */
function stripWebp(data: Buffer): Buffer {
  const DROP = new Set(["EXIF", "XMP "]);
  const chunks: Buffer[] = [];
  let offset = 12;
  while (offset < data.length) {
    need(offset + 8 <= data.length);
    const type = data.toString("ascii", offset, offset + 4);
    const size = data.readUInt32LE(offset + 4);
    const end = offset + 8 + size + (size % 2);
    need(end <= data.length);
    if (!DROP.has(type)) {
      const chunk = Buffer.from(data.subarray(offset, end));
      if (type === "VP8X") {
        need(chunk.length >= 9);
        chunk[8] = (chunk[8] ?? 0) & ~(0x08 | 0x04); // EXIF and XMP presence bits
      }
      chunks.push(chunk);
    }
    offset = end;
  }
  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(4 + body.length, 4);
  header.write("WEBP", 8, "ascii");
  return Buffer.concat([header, body]);
}

export function stripImageMetadata(data: Buffer, type: ImageType): Buffer {
  switch (type) {
    case "jpeg":
      return stripJpeg(data);
    case "png":
      return stripPng(data);
    case "webp":
      return stripWebp(data);
  }
}

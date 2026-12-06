import { describe, expect, it } from "vitest";

import { detectImageType, InvalidImageError, stripImageMetadata } from "./image.js";

const pngChunk = (type: string, data: Buffer) => {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(data.length, 0);
  header.write(type, 4, "ascii");
  return Buffer.concat([header, data, Buffer.alloc(4)]); // CRC not validated here
};
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const jpegSegment = (marker: number, data: Buffer) => {
  const header = Buffer.from([0xff, marker, 0, 0]);
  header.writeUInt16BE(data.length + 2, 2);
  return Buffer.concat([header, data]);
};

const webpChunk = (type: string, data: Buffer) => {
  const header = Buffer.alloc(8);
  header.write(type, 0, "ascii");
  header.writeUInt32LE(data.length, 4);
  return Buffer.concat([header, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
};
const riff = (body: Buffer) => {
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(4 + body.length, 4);
  header.write("WEBP", 8, "ascii");
  return Buffer.concat([header, body]);
};

describe("detectImageType", () => {
  it("recognises PNG, JPEG and WebP by signature", () => {
    expect(detectImageType(Buffer.concat([PNG_SIG, Buffer.alloc(4)]))).toBe("png");
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(detectImageType(riff(Buffer.alloc(0)))).toBe("webp");
  });

  it("rejects anything else, including SVG and HTML", () => {
    expect(detectImageType(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(detectImageType(Buffer.from("GIF89a"))).toBeNull();
  });
});

describe("stripImageMetadata", () => {
  it("removes PNG text, EXIF and time chunks and keeps image data", () => {
    const ihdr = pngChunk("IHDR", Buffer.alloc(13, 1));
    const idat = pngChunk("IDAT", Buffer.from("pixels"));
    const iend = pngChunk("IEND", Buffer.alloc(0));
    const input = Buffer.concat([
      PNG_SIG,
      ihdr,
      pngChunk("tEXt", Buffer.from("Author\0Jane")),
      pngChunk("eXIf", Buffer.from("GPS")),
      idat,
      pngChunk("tIME", Buffer.alloc(7)),
      iend,
    ]);
    expect(stripImageMetadata(input, "png")).toEqual(Buffer.concat([PNG_SIG, ihdr, idat, iend]));
  });

  it("removes JPEG EXIF, IPTC and comments but keeps JFIF and scan data", () => {
    const soi = Buffer.from([0xff, 0xd8]);
    const jfif = jpegSegment(0xe0, Buffer.from("JFIF\0"));
    const scan = Buffer.from([0xff, 0xda, 0x00, 0x02, 0x12, 0x34, 0xff, 0xd9]);
    const input = Buffer.concat([
      soi,
      jfif,
      jpegSegment(0xe1, Buffer.from("Exif\0\0GPS")),
      jpegSegment(0xed, Buffer.from("Photoshop")),
      jpegSegment(0xfe, Buffer.from("comment")),
      scan,
    ]);
    expect(stripImageMetadata(input, "jpeg")).toEqual(Buffer.concat([soi, jfif, scan]));
  });

  it("removes WebP EXIF/XMP chunks, clears VP8X flags and fixes the RIFF size", () => {
    const vp8x = Buffer.alloc(10);
    vp8x[0] = 0x08 | 0x04 | 0x10; // EXIF + XMP + alpha
    const image = webpChunk("VP8L", Buffer.from("pix"));
    const input = riff(
      Buffer.concat([
        webpChunk("VP8X", vp8x),
        image,
        webpChunk("EXIF", Buffer.from("GPS")),
        webpChunk("XMP ", Buffer.from("<x/>")),
      ]),
    );
    const output = stripImageMetadata(input, "webp");
    expect(output.includes(Buffer.from("EXIF"))).toBe(false);
    expect(output.includes(Buffer.from("XMP "))).toBe(false);
    expect(output[20]).toBe(0x10); // only the alpha flag remains
    expect(output.readUInt32LE(4)).toBe(output.length - 8);
  });

  it("rejects truncated files", () => {
    const truncated = Buffer.concat([PNG_SIG, pngChunk("IHDR", Buffer.alloc(13)).subarray(0, 10)]);
    expect(() => stripImageMetadata(truncated, "png")).toThrow(InvalidImageError);
    expect(() => stripImageMetadata(Buffer.from([0xff, 0xd8, 0xff]), "jpeg")).toThrow(
      InvalidImageError,
    );
  });
});

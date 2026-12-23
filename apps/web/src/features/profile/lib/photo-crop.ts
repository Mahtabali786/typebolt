/**
 * Choosing the square of a photo that becomes the profile picture. Positions are in the
 * photo's own pixels, so the same crop drives the preview and the saved image.
 */
export interface PhotoSize {
  width: number;
  height: number;
}

export interface PhotoCrop {
  /** 1 shows as much of the photo as fits a square; more is closer. */
  zoom: number;
  /** The square's middle. */
  x: number;
  y: number;
}

/**
 * The saved picture's side. A power of two: browsers shrink pictures by halves, so it lands
 * exactly on the header's 32 px (and 64 px on dense screens) and stays crisp.
 */
export const PHOTO_SIDE = 512;
/** A crop with fewer pixels than this looks soft at the largest size shown. */
export const SOFT_BELOW = 160;
const CLOSEST = 4;
/** Zooming in further than this many pixels a side only shows a blur. */
const FEWEST_PIXELS = 96;

const between = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), Math.max(low, high));

export function maxZoom({ width, height }: PhotoSize): number {
  return between(Math.min(width, height) / FEWEST_PIXELS, 1, CLOSEST);
}

/** The square's side for a zoom. */
export function cropSide({ width, height }: PhotoSize, zoom: number): number {
  return Math.min(width, height) / zoom;
}

/** The nearest crop that lies entirely on the photo. */
export function clampCrop(photo: PhotoSize, crop: PhotoCrop): PhotoCrop {
  const zoom = between(crop.zoom, 1, maxZoom(photo));
  const half = cropSide(photo, zoom) / 2;
  return {
    zoom,
    x: between(crop.x, half, photo.width - half),
    y: between(crop.y, half, photo.height - half),
  };
}

/** Where a crop starts: in the middle, but near the top of a tall photo, where the face is. */
export function firstCrop(photo: PhotoSize): PhotoCrop {
  const spare = Math.max(0, photo.height - photo.width);
  return clampCrop(photo, {
    zoom: 1,
    x: photo.width / 2,
    y: Math.min(photo.width, photo.height) / 2 + spare * 0.1,
  });
}

/**
 * The cropped square as a file: PHOTO_SIDE a side, scaled down by halves so no detail
 * is skipped over. Drawing it also applies the photo's rotation and leaves its metadata out.
 */
export async function cropPhoto(image: HTMLImageElement, crop: PhotoCrop): Promise<Blob> {
  const photo = { width: image.naturalWidth, height: image.naturalHeight };
  const { zoom, x, y } = clampCrop(photo, crop);
  const side = cropSide(photo, zoom);

  let size = PHOTO_SIDE;
  while (size * 2 <= side && size < 4096) size *= 2;
  let canvas = square(size);
  draw(canvas, image, x - side / 2, y - side / 2, side);
  while (size > PHOTO_SIDE) {
    size /= 2;
    const smaller = square(size);
    draw(smaller, canvas, 0, 0, canvas.width);
    canvas = smaller;
  }

  const webp = await toBlob(canvas, "image/webp");
  if (webp?.type === "image/webp") return webp;
  // A browser that can't write WebP: JPEG, which has no transparency.
  const context = canvas.getContext("2d");
  if (context) {
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  const jpeg = await toBlob(canvas, "image/jpeg");
  if (!jpeg) throw new Error("The photo could not be prepared");
  return jpeg;
}

function square(side: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  return canvas;
}

function draw(
  onto: HTMLCanvasElement,
  from: CanvasImageSource,
  x: number,
  y: number,
  side: number,
) {
  const context = onto.getContext("2d");
  if (!context) throw new Error("The photo could not be prepared");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(from, x, y, side, side, 0, 0, onto.width, onto.height);
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, 0.92);
  });

"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import {
  clampCrop,
  cropPhoto,
  cropSide,
  firstCrop,
  maxZoom,
  SOFT_BELOW,
  type PhotoCrop,
} from "../lib/photo-crop";

/** The crop area's side on screen, px. */
const VIEW = 256;
/** The picture as the site shows it: on a profile, and in the header. */
const PREVIEWS = [80, 32] as const;

/** The photo behind a square window `side` px wide, showing the crop. */
function CroppedPhoto({
  image,
  crop,
  side,
}: {
  image: HTMLImageElement;
  crop: PhotoCrop;
  side: number;
}) {
  const photo = { width: image.naturalWidth, height: image.naturalHeight };
  const scale = side / cropSide(photo, crop.zoom);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a local file, not yet uploaded.
    <img
      src={image.src}
      alt=""
      draggable={false}
      className="pointer-events-none absolute top-0 left-0 max-w-none select-none"
      style={{
        width: photo.width * scale,
        height: photo.height * scale,
        transform: `translate(${String(side / 2 - crop.x * scale)}px, ${String(side / 2 - crop.y * scale)}px)`,
      }}
    />
  );
}

/** Position and zoom a chosen photo, then save the part inside the circle. */
export function PhotoDialog({
  image,
  pending,
  error,
  onSave,
  onClose,
}: {
  image: HTMLImageElement;
  pending: boolean;
  error: string | null;
  onSave: (photo: Blob) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const photo = { width: image.naturalWidth, height: image.naturalHeight };
  const [crop, setCrop] = useState(() => firstCrop(photo));
  const [failed, setFailed] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const closest = maxZoom(photo);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => {
      element.close();
    };
  }, []);

  const change = (next: (current: PhotoCrop) => PhotoCrop) => {
    setCrop((current) => clampCrop(photo, next(current)));
  };
  /** Move the photo by screen pixels. */
  const move = (dx: number, dy: number) => {
    change((current) => {
      const perPixel = cropSide(photo, current.zoom) / VIEW;
      return { ...current, x: current.x - dx * perPixel, y: current.y - dy * perPixel };
    });
  };

  const message = failed ? "That photo couldn't be prepared. Try another one." : error;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="photo-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
      className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-(--radius-card) border border-border bg-surface p-0 text-fg shadow-xl backdrop:bg-black/45"
    >
      <div className="flex flex-col gap-5 p-5">
        <div>
          <h2 id="photo-title" className="text-lg font-semibold">
            Position your photo
          </h2>
          <p className="mt-1 text-sm text-fg-muted">
            Drag it so your face is inside the circle, and zoom in if you like.
          </p>
        </div>

        <div
          role="group"
          tabIndex={0}
          aria-label="Photo position. Use the arrow keys to move it."
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            move(event.clientX - drag.current.x, event.clientY - drag.current.y);
            drag.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 24 : 6;
            const by = {
              ArrowLeft: [-step, 0],
              ArrowRight: [step, 0],
              ArrowUp: [0, -step],
              ArrowDown: [0, step],
            }[event.key];
            if (!by) return;
            event.preventDefault();
            move(by[0] ?? 0, by[1] ?? 0);
          }}
          className="relative mx-auto cursor-grab touch-none overflow-hidden rounded-xl bg-surface-muted active:cursor-grabbing"
          style={{ width: VIEW, height: VIEW }}
        >
          <CroppedPhoto image={image} crop={crop} side={VIEW} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-white shadow-[0_0_0_9999px_rgb(0_0_0/0.55)]"
          />
        </div>

        <label className="flex items-center gap-3 text-sm">
          <span className="text-fg-muted">Zoom</span>
          <input
            type="range"
            min={1}
            max={closest}
            step={0.01}
            value={crop.zoom}
            disabled={closest === 1}
            onChange={(event) => {
              const zoom = Number(event.target.value);
              change((current) => ({ ...current, zoom }));
            }}
            className="min-w-0 flex-1 accent-(--tl-accent)"
          />
        </label>

        <div className="flex items-center gap-4">
          <span className="text-sm text-fg-muted">Preview</span>
          {PREVIEWS.map((side) => (
            <span
              key={side}
              aria-hidden="true"
              className="relative shrink-0 overflow-hidden rounded-full"
              style={{ width: side, height: side }}
            >
              <CroppedPhoto image={image} crop={crop} side={side} />
            </span>
          ))}
        </div>

        {message ? (
          <p className="text-sm text-error" role="alert">
            {message}
          </p>
        ) : (
          cropSide(photo, crop.zoom) < SOFT_BELOW && (
            <p className="text-sm text-fg-muted" role="status">
              This part of the photo is small and may look soft. A larger photo will be sharper.
            </p>
          )
        )}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            pending={pending}
            onClick={() => {
              setFailed(false);
              cropPhoto(image, crop).then(onSave, () => {
                setFailed(true);
              });
            }}
          >
            Save photo
          </Button>
        </div>
      </div>
    </dialog>
  );
}

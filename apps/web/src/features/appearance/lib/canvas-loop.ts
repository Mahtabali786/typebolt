"use client";

import { useEffect, useRef } from "react";

/**
 * The shared pointer position for effects that follow it: one passive listener for the
 * whole page, installed on first use. Reading it costs nothing; nothing re-renders.
 */
export const pointer = { x: -9999, y: -9999, moved: 0 };
let listening = false;
export function trackPointer(): void {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener(
    "pointermove",
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.moved = performance.now();
    },
    { passive: true },
  );
}

/** A theme colour read from the element (custom properties inherit, previews included). */
export function token(element: Element, name: string, fallback: string): string {
  return getComputedStyle(element).getPropertyValue(name).trim() || fallback;
}

export interface CanvasScene {
  /** Draws one frame; `dt` in seconds (0 for the single still frame). */
  frame: (context: CanvasRenderingContext2D, dt: number, now: number) => void;
  /** Called when the canvas changes size (CSS pixels). */
  resize?: (width: number, height: number) => void;
}

/**
 * Runs a canvas scene responsibly: sized to its element (at most 1.5× pixels), at most
 * `fps` frames a second, paused while the page is hidden, and a single still frame when
 * `still` (reduced motion, low-powered device). Everything is torn down on unmount.
 */
export function useCanvasScene(
  create: (canvas: HTMLCanvasElement) => CanvasScene,
  { still, fps = 60 }: { still: boolean; fps?: number },
) {
  const ref = useRef<HTMLCanvasElement>(null);
  const createRef = useRef(create);
  useEffect(() => {
    createRef.current = create;
  });

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const scene = createRef.current(canvas);
    let frame = 0;
    let last = performance.now();
    const minGap = 1000 / fps - 2;

    const size = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.resize?.(width, height);
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // Held still during a typing test, so the frame budget goes to the keystrokes.
      if (document.documentElement.hasAttribute("data-test-running")) {
        last = now;
        return;
      }
      if (now - last < minGap) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      scene.frame(context, dt, now);
    };
    const start = () => {
      if (frame || still || document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    const observer = new ResizeObserver(() => {
      size();
      if (still) scene.frame(context, 0, performance.now());
    });
    observer.observe(canvas);
    size();
    if (still) scene.frame(context, 0, performance.now());
    else start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [still, fps]);

  return ref;
}

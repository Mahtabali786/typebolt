"use client";

import type { VisualEffect } from "@typinglab/shared";
import { lazy, Suspense, useEffect, useRef, type RefObject } from "react";

import { cx } from "@/lib/cx";
import { useAppearanceStore } from "@/stores/appearance-store";

import { pointer, trackPointer } from "../lib/canvas-loop";
import { SceneView } from "./scene-view";

const CanvasScene = lazy(() => import("../scenes/canvas-scene"));

/** Pointer-following effects: one rAF loop that runs only while the pointer moves. */
type Ref = RefObject<HTMLDivElement | null>;

function usePointerFollow(
  refs: { cursor: Ref; spotlight: Ref; scene: Ref },
  on: { cursor: boolean; spotlight: boolean; parallax: boolean },
  intensity: number,
) {
  const active = on.cursor || on.spotlight || on.parallax;
  useEffect(() => {
    if (!active) return;
    trackPointer();
    const targets = {
      cursor: refs.cursor.current,
      spotlight: refs.spotlight.current,
      scene: refs.scene.current,
    };
    let frame = 0;
    const shown = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const tick = () => {
      frame = 0;
      const tx = pointer.x < -1000 ? window.innerWidth / 2 : pointer.x;
      const ty = pointer.y < -1000 ? window.innerHeight / 2 : pointer.y;
      shown.x += (tx - shown.x) * 0.18;
      shown.y += (ty - shown.y) * 0.18;
      const transform = `translate3d(${shown.x.toFixed(1)}px, ${shown.y.toFixed(1)}px, 0)`;
      if (on.cursor && targets.cursor) targets.cursor.style.transform = transform;
      if (on.spotlight && targets.spotlight) targets.spotlight.style.transform = transform;
      if (on.parallax && targets.scene) {
        const k = 6 + 18 * intensity;
        const px = (shown.x / window.innerWidth - 0.5) * -k;
        const py = (shown.y / window.innerHeight - 0.5) * -k;
        targets.scene.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) scale(1.04)`;
      }
      // Keep easing towards the pointer, then rest until it moves again.
      if (Math.abs(tx - shown.x) > 0.5 || Math.abs(ty - shown.y) > 0.5) schedule();
    };
    const schedule = () => {
      if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", schedule, { passive: true });
    schedule();
    return () => {
      window.removeEventListener("pointermove", schedule);
      cancelAnimationFrame(frame);
      if (targets.scene) targets.scene.style.transform = "";
    };
  }, [
    active,
    on.cursor,
    on.spotlight,
    on.parallax,
    intensity,
    refs.cursor,
    refs.spotlight,
    refs.scene,
  ]);
}

/** Ripples where the pointer presses: a few rings at most, each removed when done. */
function useRipples(ref: Ref, on: boolean) {
  useEffect(() => {
    const layer = ref.current;
    if (!on || !layer) return;
    const onDown = (event: PointerEvent) => {
      if (layer.childElementCount > 6) layer.firstElementChild?.remove();
      const ring = document.createElement("span");
      ring.className = "fx fx-ripple";
      ring.style.left = `${String(event.clientX)}px`;
      ring.style.top = `${String(event.clientY)}px`;
      ring.addEventListener("animationend", () => {
        ring.remove();
      });
      layer.appendChild(ring);
    };
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown);
      layer.replaceChildren();
    };
  }, [ref, on]);
}

/**
 * The site-wide appearance layer, mounted once: the background scene and the visual
 * effects behind every page, and the few that sit in front (ripples, edge glow, both
 * click-through). Reads only the appearance store, so typing never re-renders it.
 */
export function AppearanceLayer() {
  const appearance = useAppearanceStore((state) => state.appearance);
  const still = useAppearanceStore((state) => state.still);
  const lowPower = useAppearanceStore((state) => state.lowPower);
  const scene = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const spotlight = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const has = (effect: VisualEffect) => appearance.effects.includes(effect);
  const interactive = !still && !lowPower;
  const speedLight = appearance.typingAmbience.includes("speed-lighting");

  usePointerFollow(
    { cursor, spotlight, scene },
    {
      cursor: interactive && has("cursor-glow"),
      spotlight: interactive && has("mouse-spotlight"),
      parallax: interactive && has("parallax"),
    },
    appearance.intensity / 100,
  );
  useRipples(front, interactive && has("ripples"));

  const nothing =
    appearance.background === "none" && appearance.effects.length === 0 && !speedLight;
  if (nothing) return null;

  return (
    <>
      <div className="fx-layer" data-fx-still={still || lowPower ? "" : undefined}>
        <div
          ref={scene}
          className={cx("absolute -inset-4", has("gradient-breathing") && "fx-breathing fx")}
          style={{ opacity: appearance.backgroundOpacity / 100 }}
        >
          <SceneView
            scene={appearance.background}
            density={appearance.density}
            intensity={appearance.intensity}
            still={still}
            lowPower={lowPower}
          />
        </div>
        {/* Every scene fades into the page at the edges. */}
        {appearance.background !== "none" && <div className="fx-veil" />}
        {has("grid-pulse") && <div className="fx fx-grid-pulse" />}
        {has("light-sweep") && <div className="fx fx-sweep" />}
        {has("ambient-shimmer") && <div className="fx fx-shimmer" />}
        {interactive && has("mouse-spotlight") && (
          <div ref={spotlight} className="fx fx-spotlight" />
        )}
        {interactive && has("cursor-glow") && <div ref={cursor} className="fx fx-cursor" />}
        {speedLight && <div className="fx fx-speed-light" />}
        <Suspense fallback={null}>
          {has("particle-connections") && (
            <CanvasScene
              key={`pc-${String(appearance.density)}-${String(appearance.intensity)}`}
              kind="particle-connections"
              density={appearance.density}
              intensity={appearance.intensity / 100}
              still={still || lowPower}
            />
          )}
          {has("interactive-waves") && (
            <CanvasScene
              key={`iw-${String(appearance.intensity)}`}
              kind="interactive-waves"
              density={appearance.density}
              intensity={appearance.intensity / 100}
              still={still || lowPower}
            />
          )}
        </Suspense>
      </div>
      <div ref={front} className="fx-front" data-fx-still={still ? "" : undefined}>
        {has("edge-glow") && <div className="fx fx-edge" />}
      </div>
    </>
  );
}

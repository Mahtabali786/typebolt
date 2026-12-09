"use client";

import type { BackgroundScene } from "@typinglab/shared";
import { lazy, Suspense } from "react";

import { CANVAS_SCENES } from "../lib/scenes";

// Each kind of scene loads only once it's chosen (most players never load the canvas code).
const CssScene = lazy(() => import("../scenes/css-scene"));
const CanvasScene = lazy(() => import("../scenes/canvas-scene"));

/**
 * One background scene, in whatever box contains it (the page, or a settings preview).
 * Canvas scenes fall back to their light CSS versions on low-powered devices.
 */
export function SceneView({
  scene,
  density,
  intensity,
  still,
  lowPower,
}: {
  scene: BackgroundScene;
  density: number;
  intensity: number;
  still: boolean;
  lowPower: boolean;
}) {
  if (scene === "none") return null;
  const canvas = CANVAS_SCENES.has(scene) && !lowPower;
  return (
    <Suspense fallback={null}>
      {canvas ? (
        <CanvasScene
          key={`${scene}-${String(density)}-${String(intensity)}`}
          kind={scene as "digital-rain" | "neon-trails"}
          density={density}
          intensity={intensity / 100}
          still={still}
        />
      ) : (
        <CssScene scene={scene} density={density} lowPower={lowPower} />
      )}
    </Suspense>
  );
}

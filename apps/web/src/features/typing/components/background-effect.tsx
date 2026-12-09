"use client";

import type { BackgroundEffect as BackgroundKind, MotionLevel } from "@typinglab/shared";
import type { CSSProperties } from "react";

/** Floating particles: fixed positions and timings, so every render draws the same field. */
const DOTS = Array.from({ length: 14 }, (_, index) => ({
  left: (index * 37 + 11) % 100,
  size: 3 + (index % 4),
  duration: 11 + ((index * 7) % 9),
  delay: -((index * 13) % 17),
  drift: ((index % 5) - 2) * 14,
}));

/**
 * The decorative layer behind a test (Settings → Motion → Background): slowly rising
 * particles, or a soft ambient glow; Cyber adds faint scan lines. CSS animations only
 * (transform and opacity, on the compositor), behind the text and never above it. With
 * motion off or reduced, the glow stays still and the particles aren't shown.
 *
 * The parent must be positioned and create a stacking context (`relative isolate`).
 */
export function BackgroundEffect({
  effect,
  motion,
  still,
  particles,
}: {
  effect: BackgroundKind;
  motion: MotionLevel;
  still: boolean;
  /** Particle effects allowed (Settings → Motion). */
  particles: boolean;
}) {
  const showDots = effect === "particles" && particles && !still;
  const scan = motion === "cyber" && !still;
  if (!showDots && effect !== "glow" && !scan) return null;
  return (
    <div
      aria-hidden="true"
      data-still={still ? "" : undefined}
      className="tl-bg pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
    >
      {effect === "glow" && (
        <>
          <span className="tl-bg-glow start-[-10%] top-[-30%]" />
          <span className="tl-bg-glow end-[-15%] bottom-[-40%] [animation-delay:-7s]" />
        </>
      )}
      {showDots &&
        DOTS.map((dot, index) => (
          <span
            key={index}
            className="tl-bg-dot"
            style={
              {
                left: `${String(dot.left)}%`,
                width: dot.size,
                height: dot.size,
                "--d": `${String(dot.duration)}s`,
                "--delay": `${String(dot.delay)}s`,
                "--drift": `${String(dot.drift)}px`,
              } as CSSProperties
            }
          />
        ))}
      {scan && <span className="tl-bg-scan" />}
    </div>
  );
}

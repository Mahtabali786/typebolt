"use client";

import { seeded } from "@/features/appearance/lib/scenes";
import { useAppearanceStore } from "@/stores/appearance-store";

const MOTES = 26;

/**
 * The typing test page's own quiet background, in layers: a slowly drifting grid, a soft
 * aurora ribbon, two glows in the theme's accents and a few twinkling motes, all under a
 * veil that fades them into the page towards the edges and keeps the centre gently lit.
 *
 * Shown only when no background scene is chosen (a chosen scene is drawn by the global layer,
 * with the same veil), and not in the Performance or Focus modes. Pure CSS, transforms and
 * opacity only; still when motion is reduced and paused while the tab is hidden. Colours come
 * from the theme's tokens, so it follows every theme by itself.
 */
export function TestAmbient() {
  const background = useAppearanceStore((state) => state.appearance.background);
  const mode = useAppearanceStore((state) => state.appearance.mode);
  const still = useAppearanceStore((state) => state.still);
  const lowPower = useAppearanceStore((state) => state.lowPower);
  if (background !== "none" || mode === "performance" || mode === "focus") return null;
  return (
    <div aria-hidden="true" className="tt-ambient" data-fx-still={still ? "" : undefined}>
      <div className="tt-ambient-grid" />
      <div className="tt-ambient-aurora" />
      <div className="tt-ambient-glow tt-ambient-glow-a" />
      <div className="tt-ambient-glow tt-ambient-glow-b" />
      {!lowPower &&
        Array.from({ length: MOTES }, (_, index) => (
          <span
            key={index}
            className="tt-ambient-mote"
            style={{
              left: `${(seeded(index, 301) * 100).toFixed(2)}%`,
              top: `${(seeded(index, 302) * 100).toFixed(2)}%`,
              animationDuration: `${(6 + seeded(index, 303) * 8).toFixed(1)}s`,
              animationDelay: `${(-seeded(index, 304) * 10).toFixed(1)}s`,
            }}
          />
        ))}
      <div className="tt-ambient-veil" />
    </div>
  );
}

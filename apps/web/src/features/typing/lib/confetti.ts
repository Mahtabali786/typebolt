import { gsap } from "gsap";

import { accentPalette } from "@/lib/accent-palette";

/**
 * A short burst of confetti from an element (decorative; removed when done). `scale`
 * shrinks the reach and pieces for small bursts (the streak).
 */
export function confetti(origin: HTMLElement, count = 48, scale = 1) {
  // The theme's accent and its shades, so the burst matches the theme.
  const c = accentPalette(origin);
  const colours = [c.accent, c.light, c.lighter, c.deep, c.warm, c.cool];
  const pieces = Array.from({ length: count }, (_, index) => {
    const piece = document.createElement("span");
    piece.setAttribute("aria-hidden", "true");
    piece.style.cssText = `position:absolute;left:50%;top:40%;width:8px;height:${String(
      6 + (index % 3) * 3,
    )}px;border-radius:2px;pointer-events:none;background:${
      colours[index % colours.length] ?? c.accent
    }`;
    origin.appendChild(piece);
    return piece;
  });
  const timeline = gsap.timeline({
    onComplete: () => {
      for (const piece of pieces) piece.remove();
    },
  });
  pieces.forEach((piece, index) => {
    const angle = (index / pieces.length) * Math.PI * 2;
    const reach = (90 + ((index * 37) % 120)) * scale;
    timeline.to(
      piece,
      {
        x: Math.cos(angle) * reach,
        y: Math.sin(angle) * reach - 40 * scale,
        rotation: (index * 47) % 360,
        duration: 0.7,
        ease: "power3.out",
      },
      0,
    );
    timeline.to(
      piece,
      { y: `+=${String(120 * scale)}`, opacity: 0, duration: 0.9, ease: "power1.in" },
      0.6,
    );
  });
}

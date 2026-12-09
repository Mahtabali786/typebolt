import { gsap } from "gsap";

const CONFETTI_COLOURS = ["#f4c0d1", "#fac775", "#9fe1cb", "#b5d4f4", "#cecbf6", "#c0dd97"];

/**
 * A short burst of confetti from an element (decorative; removed when done). `scale`
 * shrinks the reach and pieces for small bursts (the streak).
 */
export function confetti(origin: HTMLElement, count = 48, scale = 1) {
  const pieces = Array.from({ length: count }, (_, index) => {
    const piece = document.createElement("span");
    piece.setAttribute("aria-hidden", "true");
    piece.style.cssText = `position:absolute;left:50%;top:40%;width:8px;height:${String(
      6 + (index % 3) * 3,
    )}px;border-radius:2px;pointer-events:none;background:${
      CONFETTI_COLOURS[index % CONFETTI_COLOURS.length] ?? "#fac775"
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

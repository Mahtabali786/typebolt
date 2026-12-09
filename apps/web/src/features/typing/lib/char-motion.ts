import type {
  CorrectAnimation,
  ErrorFeedback,
  IncorrectAnimation,
  WordAnimation,
} from "@typinglab/shared";
import { gsap } from "gsap";

import type { MotionPreset } from "./motion";
import { animateElement } from "./typing-effects";

/**
 * Animations on the text itself (Settings → Motion → Customise): how a correct character
 * lands, how a mistyped one reacts, how a finished word acknowledges it, and the feedback on
 * a mistake. Used by the typing surface and by the settings previews alike.
 *
 * Only transforms, opacity, filters and colours change: never size or layout, so the caret
 * (placed from layout positions, `layoutBox`) and the line scroll are unaffected. GSAP's
 * `overwrite` and the Web Animations kept per element and kind replace an animation still
 * running instead of stacking, and everything clears itself when done.
 */

/** Characters are inline: transforms need a box, so GSAP gives one for the animation. */
const BOX = { display: "inline-block" } as const;
const CLEAR = { clearProps: "display,transform", overwrite: true } as const;

export interface LandOptions {
  /** The font size in px, for distances in proportion to the text. */
  em: number;
  /** Typing effects already fade the character back in: don't animate its opacity too. */
  effectsFade: boolean;
}

export function animateCorrect(
  element: HTMLElement,
  kind: CorrectAnimation,
  motion: MotionPreset,
  { em, effectsFade }: LandOptions,
): void {
  const { land, pop, k } = motion;
  switch (kind) {
    case "pop":
      gsap.fromTo(
        element,
        { ...BOX, y: pop.y, scale: pop.scale },
        { y: 0, scale: 1, duration: pop.duration, ease: pop.ease, ...CLEAR },
      );
      break;
    case "slide":
      gsap.fromTo(
        element,
        { ...BOX, y: em * 0.3 * k },
        { y: 0, duration: land.duration, ease: land.ease, ...CLEAR },
      );
      break;
    case "float":
      gsap.fromTo(
        element,
        { ...BOX, y: -em * 0.28 * k },
        { y: 0, duration: land.duration * 1.4, ease: "sine.out", ...CLEAR },
      );
      break;
    case "scale-in":
      gsap.fromTo(
        element,
        { ...BOX, scale: 1 - 0.35 * k },
        { scale: 1, duration: land.duration, ease: "power2.out", ...CLEAR },
      );
      break;
    case "slide-down":
      gsap.fromTo(
        element,
        { ...BOX, y: -em * 0.3 * k },
        { y: 0, duration: land.duration, ease: land.ease, ...CLEAR },
      );
      break;
    case "elastic":
      gsap.fromTo(
        element,
        { ...BOX, scale: 1 + 0.35 * k },
        { scale: 1, duration: land.duration * 2.2, ease: "elastic.out(1, 0.45)", ...CLEAR },
      );
      break;
    case "typewriter":
      // Struck onto the page: a quick drop with a hard stop, no easing out.
      gsap.fromTo(
        element,
        { ...BOX, y: -em * 0.12 * k, scaleY: 1 + 0.12 * k },
        { y: 0, scaleY: 1, duration: Math.min(0.09, land.duration), ease: "steps(2)", ...CLEAR },
      );
      break;
    case "glow":
      animateElement(
        element,
        "land",
        [
          { textShadow: `0 0 ${String(Math.round(em * 0.45 * k))}px var(--tl-accent)` },
          { textShadow: "0 0 0 transparent" },
        ],
        { duration: land.duration * 1600, easing: "ease-out" },
      );
      break;
    case "color":
      // The character simply takes its typed colour, at once (as the fastest typing sites
      // do): a colour fade can't run on the compositor, and repainting the text every frame
      // while typing delayed each keystroke reaching the screen.
      break;
    case "fade":
      if (!effectsFade) {
        animateElement(element, "land", [{ opacity: 0.3 }, { opacity: 1 }], {
          duration: land.duration * 1000,
          easing: "ease-out",
        });
      }
      break;
    case "dissolve":
      animateElement(
        element,
        "land",
        [
          { filter: `blur(${String(1.5 + 2.5 * k)}px)`, ...(!effectsFade && { opacity: 0.2 }) },
          { filter: "blur(0px)", ...(!effectsFade && { opacity: 1 }) },
        ],
        { duration: land.duration * 1200, easing: "ease-out" },
      );
      break;
  }
}

export function animateIncorrect(
  element: HTMLElement,
  kind: IncorrectAnimation,
  motion: MotionPreset,
  em: number,
): void {
  const { shake, k } = motion;
  switch (kind) {
    case "shake":
      gsap.fromTo(
        element,
        { ...BOX, x: 0 },
        {
          x: shake.x * 0.8,
          duration: shake.duration / 4,
          repeat: 3,
          yoyo: true,
          ease: "sine.inOut",
          ...CLEAR,
        },
      );
      break;
    case "bounce":
      gsap.fromTo(
        element,
        { ...BOX, y: -em * 0.25 * k },
        { y: 0, duration: 0.45, ease: "bounce.out", ...CLEAR },
      );
      break;
    case "glitch": {
      const d = Math.max(1, Math.round(2 * k));
      animateElement(
        element,
        "mistake",
        [
          { textShadow: `${String(d)}px 0 #ff2a6d, -${String(d)}px 0 #05d9e8` },
          { textShadow: `-${String(d)}px 1px #ff2a6d, ${String(d)}px -1px #05d9e8` },
          { textShadow: `${String(d + 1)}px 0 #ff2a6d, -${String(d)}px 0 #05d9e8` },
          { textShadow: "none" },
        ],
        { duration: 300, easing: "steps(4, end)" },
      );
      break;
    }
    case "flash":
      animateElement(
        element,
        "mistake",
        [
          { backgroundColor: "color-mix(in srgb, var(--tl-error) 38%, transparent)" },
          { backgroundColor: "transparent" },
        ],
        { duration: 380, easing: "ease-out" },
      );
      break;
  }
}

/** A word typed without mistakes, as the next one starts. */
export function animateWord(
  word: HTMLElement,
  kind: WordAnimation,
  motion: MotionPreset,
  em: number,
) {
  const { land, pop, k } = motion;
  switch (kind) {
    case "pop":
      gsap.fromTo(
        word,
        { scale: 1 + 0.06 * k },
        {
          scale: 1,
          duration: pop.duration,
          ease: pop.ease,
          clearProps: "transform",
          overwrite: true,
        },
      );
      break;
    case "slide":
      gsap.fromTo(
        word,
        { y: -em * 0.12 * k },
        {
          y: 0,
          duration: land.duration,
          ease: land.ease,
          clearProps: "transform",
          overwrite: true,
        },
      );
      break;
    case "fade":
      animateElement(word, "word", [{ opacity: 0.5 }, { opacity: 1 }], {
        duration: land.duration * 1100,
        easing: "ease-out",
      });
      break;
    case "none":
      break;
  }
}

/** Feedback on a mistake beyond the character: the word shakes, the text flashes… */
export function errorFeedback(
  kind: ErrorFeedback,
  word: HTMLElement | null,
  surface: HTMLElement | null,
  motion: MotionPreset,
): void {
  const { shake, k } = motion;
  if (kind === "shake" && word) {
    gsap.fromTo(
      word,
      { x: 0 },
      {
        x: shake.x,
        duration: shake.duration / 4,
        repeat: 3,
        yoyo: true,
        ease: "sine.inOut",
        clearProps: "transform",
        // A second mistake restarts the shake instead of stacking a second one on it.
        overwrite: true,
      },
    );
  } else if (kind === "subtle" && word) {
    gsap.fromTo(
      word,
      { x: 0 },
      {
        x: 1.5 * k,
        duration: 0.07,
        repeat: 1,
        yoyo: true,
        clearProps: "transform",
        overwrite: true,
      },
    );
  } else if (kind === "flash" && surface) {
    animateElement(
      surface,
      "flash",
      [
        { backgroundColor: "color-mix(in srgb, var(--tl-error) 10%, transparent)" },
        { backgroundColor: "transparent" },
      ],
      { duration: 360, easing: "ease-out" },
    );
  }
}

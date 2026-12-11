"use client";

import {
  RACE_SKIN_INFO,
  type RaceAnimation,
  type RaceCharacter,
  type RaceSkin,
} from "@typinglab/shared";
import type { CSSProperties, JSX } from "react";

import { Avatar, nameHue } from "@/components/ui/avatar";
import { cx } from "@/lib/cx";

/**
 * A racer on the track. Every character is drawn in the racer's own colour (the hue of their
 * avatar), so a player looks the same on everyone's screen. The animation is CSS only
 * (globals.css, `rc-*`): limbs swing on transforms, the cycle speeds up with the racer's
 * wpm, and nothing re-renders per frame.
 */

export type CharacterPose = "idle" | "run" | "win";

export interface RaceCharacterProps {
  character: RaceCharacter;
  name: string;
  avatarUrl: string | null;
  pose: CharacterPose;
  /** Live speed: sets the run cycle (faster typing, faster legs). */
  wpm: number;
  animation: RaceAnimation;
  /** Dust puffs behind a running character. */
  dust?: boolean;
  /** Speed streaks behind a fast character. */
  speedLines?: boolean;
  /** Rendered size in rem. */
  size?: number;
  /** An earned colourway; "classic" (the default) is the colour of the name. */
  skin?: RaceSkin;
  className?: string;
}

/** Seconds per stride: about 0.9 s at a stroll, down to 0.3 s for the fastest typists. */
export const strideSeconds = (wpm: number): number =>
  Math.min(0.9, Math.max(0.3, 36 / Math.max(20, wpm)));

const o = (x: number, y: number): CSSProperties => ({
  transformOrigin: `${String(x)}px ${String(y)}px`,
});

/** A runner in a helmet and racing kit. */
function Runner() {
  const leg = (side: "a" | "b") => (
    <g className={cx("rc-thigh", `rc-${side}`)} style={o(22, 27)}>
      <line x1="22" y1="27" x2="22" y2="36" />
      <g className={cx("rc-shin", `rc-${side}`)} style={o(22, 36)}>
        <line x1="22" y1="36" x2="22" y2="44.5" />
        <line x1="22" y1="44.5" x2="25.5" y2="44.5" />
      </g>
    </g>
  );
  const arm = (side: "a" | "b") => (
    <g className={cx("rc-arm", `rc-${side}`)} style={o(25, 17)}>
      <line x1="25" y1="17" x2="25" y2="23.5" />
      <g className={cx("rc-fore", `rc-${side}`)} style={o(25, 23.5)}>
        <line x1="25" y1="23.5" x2="25" y2="29" />
      </g>
    </g>
  );
  return (
    <g className="rc-bob" style={o(24, 44)}>
      <g className="rc-lean" style={o(22, 30)}>
        {/* Far limbs first, a shade darker, so the near ones read in front. */}
        <g stroke="var(--c-dark)" strokeWidth="3.4" strokeLinecap="round" opacity="0.75">
          {leg("b")}
          {arm("b")}
        </g>
        <line
          x1="25"
          y1="16"
          x2="22"
          y2="27.5"
          stroke="var(--c-main)"
          strokeWidth="7.5"
          strokeLinecap="round"
        />
        <line
          x1="24.6"
          y1="18"
          x2="22.6"
          y2="25.5"
          stroke="#fff"
          strokeOpacity="0.35"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <g stroke="var(--c-dark)" strokeWidth="3.4" strokeLinecap="round">
          {leg("a")}
          {arm("a")}
        </g>
        <circle cx="28.5" cy="9.5" r="5.3" fill="var(--c-main)" />
        <path d="M29 7.6h4.3a1.8 1.8 0 0 1 0 3.6H29z" fill="#fff" opacity="0.92" />
        <path
          d="M24.2 7.4a5.3 5.3 0 0 1 3-3"
          stroke="#fff"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    </g>
  );
}

/** A fox at full gallop, tail streaming behind. */
function Fox() {
  const leg = (x: number, group: "front" | "back", side: "a" | "b") => (
    <g className={cx("rc-paw", `rc-${group}`, `rc-${side}`)} style={o(x, 33)}>
      <line x1={x} y1="33" x2={x} y2="44" />
    </g>
  );
  return (
    <g className="rc-bob" style={o(24, 44)}>
      <g className="rc-gallop" style={o(22, 30)}>
        <g className="rc-tail" style={o(12, 29)}>
          <path
            d="M13 28c-6-1-10-4-11-9 3 2 7 2.5 10 3.5 2.5.8 3.5 2.5 1 5.5z"
            fill="var(--c-main)"
          />
          <path d="M2 19c1.2 2.6 3.4 3.9 6 4.4-2.6.4-5-.6-6-4.4z" fill="#fff" />
        </g>
        <g stroke="var(--c-dark)" strokeWidth="2.6" strokeLinecap="round">
          {leg(16, "back", "b")}
          {leg(28, "front", "b")}
        </g>
        <ellipse cx="22" cy="29.5" rx="11" ry="6" fill="var(--c-main)" />
        <ellipse cx="27" cy="31.5" rx="5" ry="3.2" fill="#fff" opacity="0.9" />
        <g stroke="var(--c-dark)" strokeWidth="2.8" strokeLinecap="round">
          {leg(18, "back", "a")}
          {leg(30, "front", "a")}
        </g>
        <g className="rc-head" style={o(33, 26)}>
          <path d="M30.5 21.5l1.6-7 4.4 5.2zM34 21l3.6-5.6 1.4 6.5z" fill="var(--c-dark)" />
          <circle cx="34.5" cy="24.5" r="5.6" fill="var(--c-main)" />
          <path d="M38 22.5l6.5 3.2-6 2.3z" fill="var(--c-main)" />
          <path d="M35 27.4l3.4-1 6 .2-6.3 2.4z" fill="#fff" />
          <circle cx="44.2" cy="25.8" r="1" fill="#1d2230" />
          <circle cx="36.4" cy="23.2" r="1.05" fill="#1d2230" />
        </g>
      </g>
    </g>
  );
}

/** A one-wheeled robot with a visor and a blinking antenna. */
function Robot() {
  return (
    <g className="rc-bob" style={o(24, 44)}>
      <g className="rc-tilt" style={o(24, 39)}>
        <line x1="24" y1="11" x2="24" y2="5.5" stroke="var(--c-dark)" strokeWidth="1.6" />
        <circle className="rc-blink" cx="24" cy="5" r="2" fill="#ffcf3f" />
        <g className={cx("rc-arm", "rc-b")} style={o(14, 21)}>
          <line
            x1="14"
            y1="21"
            x2="10"
            y2="28"
            stroke="var(--c-dark)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
        <rect x="21.5" y="30" width="5" height="5" rx="1" fill="var(--c-dark)" />
        <rect x="13" y="11" width="22" height="20" rx="6" fill="var(--c-main)" />
        <rect x="14.5" y="12.5" width="9" height="3" rx="1.5" fill="#fff" opacity="0.3" />
        <rect x="16.5" y="16" width="15" height="8" rx="3" fill="#1b2130" />
        <circle className="rc-eye" cx="21.5" cy="20" r="1.7" fill="#7df9ff" style={o(21.5, 20)} />
        <circle className="rc-eye" cx="27.5" cy="20" r="1.7" fill="#7df9ff" style={o(27.5, 20)} />
        <g className={cx("rc-arm", "rc-a")} style={o(34, 21)}>
          <line
            x1="34"
            y1="21"
            x2="38"
            y2="28"
            stroke="var(--c-dark)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
      </g>
      <g className="rc-wheel" style={o(24, 39)}>
        <circle cx="24" cy="39" r="5.6" fill="#262c3a" stroke="var(--c-dark)" strokeWidth="1.6" />
        <path d="M24 34.2v9.6M19.2 39h9.6" stroke="#9aa3b5" strokeWidth="1.3" />
        <circle cx="24" cy="39" r="1.5" fill="var(--c-main)" />
      </g>
    </g>
  );
}

/** A little rocket with a flickering flame. */
function Rocket() {
  return (
    <g className="rc-bob rc-float" style={o(24, 24)}>
      <g className="rc-flame" style={o(11, 26)}>
        <path d="M11 22c-5 .5-8.5 2-10 4 1.5 2 5 3.5 10 4z" fill="#ff7a1a" />
        <path d="M11 23.5c-3 .3-5.2 1.3-6.2 2.5 1 1.2 3.2 2.2 6.2 2.5z" fill="#ffd54f" />
      </g>
      <path d="M14 20l-4-7h6l5.5 7zM14 32l-4 7h6l5.5-7z" fill="var(--c-dark)" />
      <path d="M11 20h22c6 0 10 2.6 12 6-2 3.4-6 6-12 6H11z" fill="var(--c-main)" />
      <path
        d="M13 21.5h19c3 0 5.4.7 7.2 1.8"
        stroke="#fff"
        strokeOpacity="0.4"
        strokeWidth="1.3"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="31" cy="26" r="3.3" fill="#dff6ff" stroke="#fff" strokeWidth="1.2" />
      <rect x="15" y="24.5" width="7" height="3" rx="1.5" fill="var(--c-dark)" opacity="0.6" />
    </g>
  );
}

const DRAWINGS: Record<Exclude<RaceCharacter, "avatar">, () => JSX.Element> = {
  runner: Runner,
  fox: Fox,
  robot: Robot,
  rocket: Rocket,
};

export function RaceCharacterFigure({
  character,
  name,
  avatarUrl,
  pose,
  wpm,
  animation,
  dust = false,
  speedLines = false,
  size = 2.75,
  skin = "classic",
  className,
}: RaceCharacterProps) {
  const hue = nameHue(name);
  const colors = RACE_SKIN_INFO[skin].colors;
  const style = {
    "--c-main": colors?.main ?? `oklch(0.64 0.16 ${String(hue)})`,
    "--c-dark": colors?.dark ?? `oklch(0.42 0.12 ${String(hue)})`,
    // Sprint: a quicker stride than the speed alone gives.
    "--cycle": `${(strideSeconds(wpm) * (animation === "sprint" ? 0.72 : 1)).toFixed(2)}s`,
    width: `${String(size)}rem`,
    height: `${String(size)}rem`,
  } as CSSProperties;
  const Drawing = character === "avatar" ? null : DRAWINGS[character];
  const running = pose === "run";
  return (
    <span
      aria-hidden="true"
      data-pose={pose}
      data-anim={animation}
      data-character={character}
      className={cx("rc relative block", className)}
      style={style}
    >
      {running && speedLines && wpm >= 45 && (
        <span className="rc-speed">
          <span />
          <span />
          <span />
        </span>
      )}
      {running && dust && character !== "rocket" && (
        <span className="rc-dust">
          <span />
          <span />
          <span />
        </span>
      )}
      {Drawing ? (
        <svg viewBox="0 0 48 48" className="relative block size-full overflow-visible">
          <ellipse
            className="rc-shadow"
            cx="24"
            cy="46"
            rx="10"
            ry="1.6"
            fill="currentColor"
            opacity="0.18"
          />
          <Drawing />
        </svg>
      ) : (
        <span className="rc-bob relative flex size-full items-end justify-center">
          <span className="block overflow-hidden rounded-full shadow-md ring-2 ring-white/80">
            <Avatar name={name} url={avatarUrl} size="sm" />
          </span>
        </span>
      )}
    </span>
  );
}

import type { ReactElement } from "react";

import { FINGER_TINT, FINGERS } from "@/features/typing/lib/keyboard-layouts";

/**
 * One drawing per guide, for its header, its card on /guides and its sharing image. Plain SVG
 * shapes with no text, components or fragments inside, because the image renderer
 * (next/og) draws the same elements.
 */
export interface CoverColors {
  /** Outlines and quiet shapes. */
  line: string;
  /** Key and panel faces. */
  face: string;
  /** Quiet marks, such as lines of text. */
  ink: string;
  accent: string;
  /** Marks drawn on the accent. */
  onAccent: string;
}

const THEME_COLORS: CoverColors = {
  line: "var(--tl-border)",
  face: "var(--tl-surface-muted)",
  ink: "var(--tl-fg-muted)",
  accent: "var(--tl-accent)",
  onAccent: "var(--tl-accent-fg)",
};

/** The site's default colours, for images made outside the page. */
export const IMAGE_COLORS: CoverColors = {
  line: "#3f3f49",
  face: "#1f1f27",
  ink: "#a1a1aa",
  accent: "#facc15",
  onAccent: "#0c0c10",
};

const COVERS: Record<string, (c: CoverColors) => ReactElement[]> = {
  // A speed gauge.
  "/guides/good-typing-speed": (c) => [
    <path
      key="track"
      d="M76 122A84 84 0 0 1 244 122"
      fill="none"
      stroke={c.line}
      strokeWidth={16}
      strokeLinecap="round"
    />,
    <path
      key="value"
      d="M76 122A84 84 0 0 1 186 42.1"
      fill="none"
      stroke={c.accent}
      strokeWidth={16}
      strokeLinecap="round"
    />,
    <path key="needle" d="M160 122L180 62" stroke={c.ink} strokeWidth={6} strokeLinecap="round" />,
    <circle key="hub" cx={160} cy={122} r={9} fill={c.ink} />,
  ],
  // Rising bars and an arrow.
  "/guides/how-to-type-faster": (c) => [
    ...[28, 40, 54, 70, 90].map((height, index) => (
      <rect
        key={height}
        x={84 + index * 32}
        y={132 - height}
        width={22}
        height={height}
        rx={5}
        fill={index === 4 ? c.accent : c.face}
        stroke={index === 4 ? c.accent : c.line}
        strokeWidth={2}
      />
    )),
    <path
      key="arrow"
      d="M84 78L132 58L188 24M188 24L168 24M188 24L181 43"
      fill="none"
      stroke={c.ink}
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />,
  ],
  // A target.
  "/guides/improve-typing-accuracy": (c) => [
    <circle key="3" cx={160} cy={75} r={60} fill={c.face} stroke={c.line} strokeWidth={2} />,
    <circle key="2" cx={160} cy={75} r={40} fill="none" stroke={c.ink} strokeWidth={5} />,
    <circle key="1" cx={160} cy={75} r={21} fill={c.accent} />,
    <path
      key="check"
      d="M151 75L158 82L170 68"
      fill="none"
      stroke={c.onAccent}
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />,
  ],
  // The home row, with F and J lit.
  "/guides/learn-touch-typing": (c) => [
    ...[0, 1, 2].flatMap((row) =>
      Array.from({ length: 8 }, (_, column) => {
        const lit = row === 1 && (column === 3 || column === 4);
        return (
          <rect
            key={`${String(row)}${String(column)}`}
            x={22 + column * 34 + row * 8}
            y={26 + row * 34}
            width={29}
            height={29}
            rx={6}
            fill={lit ? c.accent : c.face}
            stroke={lit ? c.accent : c.line}
            strokeWidth={2}
          />
        );
      }),
    ),
    <path
      key="ridges"
      d="M140 82H151M174 82H185"
      stroke={c.onAccent}
      strokeWidth={3}
      strokeLinecap="round"
    />,
  ],
  // An eye on the screen, not on the keys.
  "/guides/type-without-looking": (c) => [
    <path
      key="eye"
      d="M34 62Q66 30 98 62Q66 94 34 62Z"
      fill={c.face}
      stroke={c.ink}
      strokeWidth={5}
      strokeLinejoin="round"
    />,
    <circle key="pupil" cx={68} cy={62} r={10} fill={c.accent} />,
    <path
      key="sight"
      d="M112 62H158"
      stroke={c.accent}
      strokeWidth={5}
      strokeDasharray="2 11"
      strokeLinecap="round"
    />,
    <rect
      key="screen"
      x={174}
      y={22}
      width={116}
      height={80}
      rx={9}
      fill={c.face}
      stroke={c.line}
      strokeWidth={3}
    />,
    <path
      key="text"
      d="M192 46H252M192 62H272M192 78H232"
      stroke={c.ink}
      strokeWidth={6}
      strokeLinecap="round"
    />,
    <path key="caret" d="M243 71V86" stroke={c.accent} strokeWidth={4} strokeLinecap="round" />,
    <path key="keys" d="M182 122H282" stroke={c.line} strokeWidth={14} strokeLinecap="round" />,
  ],
  // Eight fingers over their home keys, in the finger colours.
  "/guides/finger-placement": (c) =>
    FINGERS.flatMap((finger, index) => {
      const x = 32 + index * 32 + (index > 3 ? 14 : 0);
      const height = [46, 62, 70, 60, 60, 70, 62, 46][index] ?? 60;
      return [
        <rect
          key={`${finger}-finger`}
          x={x}
          y={92 - height}
          width={20}
          height={height}
          rx={10}
          fill={FINGER_TINT[finger]}
        />,
        <rect
          key={`${finger}-key`}
          x={x - 3}
          y={104}
          width={26}
          height={26}
          rx={6}
          fill={c.face}
          stroke={index === 3 || index === 4 ? c.accent : c.line}
          strokeWidth={3}
        />,
      ];
    }),
  // A stopwatch at speed.
  "/guides/fastest-typing-speed": (c) => [
    <path
      key="wind"
      d="M44 52H92M28 78H84M50 104H94"
      stroke={c.line}
      strokeWidth={8}
      strokeLinecap="round"
    />,
    <path
      key="button"
      d="M178 12H202M190 14V28M231 36L239 28"
      stroke={c.ink}
      strokeWidth={8}
      strokeLinecap="round"
    />,
    <circle key="case" cx={190} cy={82} r={52} fill={c.face} stroke={c.ink} strokeWidth={6} />,
    <path key="slice" d="M190 82V44A38 38 0 0 1 225 97Z" fill={c.accent} />,
    <circle key="hub" cx={190} cy={82} r={6} fill={c.ink} />,
  ],
  // A form and a numeric keypad.
  "/guides/data-entry-typing-speed": (c) => [
    ...[0, 1, 2].map((row) => (
      <rect
        key={`field${String(row)}`}
        x={34}
        y={22 + row * 38}
        width={122}
        height={28}
        rx={6}
        fill={c.face}
        stroke={row === 1 ? c.accent : c.line}
        strokeWidth={3}
      />
    )),
    <path
      key="values"
      d="M48 36H104M48 74H88M48 112H120"
      stroke={c.ink}
      strokeWidth={6}
      strokeLinecap="round"
    />,
    ...Array.from({ length: 9 }, (_, index) => (
      <rect
        key={`key${String(index)}`}
        x={182 + (index % 3) * 38}
        y={20 + Math.floor(index / 3) * 38}
        width={32}
        height={32}
        rx={7}
        fill={index === 4 ? c.accent : c.face}
        stroke={index === 4 ? c.accent : c.line}
        strokeWidth={2}
      />
    )),
  ],
  // The phone study's six age groups, to scale.
  "/guides/typing-speed-by-age": (c) => [
    ...[24.3, 39.6, 36.5, 32.2, 28.9, 26.3].map((wpm, index) => (
      <rect
        key={wpm}
        x={62 + index * 34}
        y={128 - wpm * 2.6}
        width={24}
        height={wpm * 2.6}
        rx={5}
        fill={index === 1 ? c.accent : c.face}
        stroke={index === 1 ? c.accent : c.line}
        strokeWidth={2}
      />
    )),
    <path key="base" d="M50 132H270" stroke={c.ink} strokeWidth={3} strokeLinecap="round" />,
  ],
  // A calculator.
  "/wpm-calculator": (c) => [
    <rect
      key="case"
      x={108}
      y={10}
      width={104}
      height={130}
      rx={12}
      fill={c.face}
      stroke={c.line}
      strokeWidth={3}
    />,
    <rect key="screen" x={120} y={22} width={80} height={26} rx={5} fill={c.accent} />,
    ...Array.from({ length: 9 }, (_, index) => (
      <rect
        key={index}
        x={120 + (index % 3) * 29}
        y={58 + Math.floor(index / 3) * 25}
        width={22}
        height={18}
        rx={4}
        fill={c.ink}
      />
    )),
  ],
};

/** The drawing for a guide's path, or null. A plain function, so the image renderer can use it. */
export function guideCover(
  path: string,
  { colors = THEME_COLORS, className }: { colors?: CoverColors; className?: string } = {},
) {
  const draw = COVERS[path];
  if (!draw) return null;
  return (
    <svg aria-hidden="true" viewBox="0 0 320 150" width={320} height={150} className={className}>
      {draw(colors)}
    </svg>
  );
}

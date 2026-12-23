import type { ReactNode } from "react";

import { FINGER_TINT, FINGERS, NUMPAD_KEYS } from "@/features/typing/lib/keyboard-layouts";
import { cx } from "@/lib/cx";

import type { FigureId } from "../landing-pages";
import { KeyboardFigure, type FigureKey } from "./keyboard-figure";

/**
 * The guides' pictures: keyboards and small charts drawn in the theme's colours, rendered on
 * the server as SVG or plain boxes, so they cost no download and follow every theme. A chart
 * has one colour (the accent marks the bar that matters) and prints each value beside it.
 */

interface Bar {
  name: string;
  /** Where the bar ends, on the chart's scale. */
  value: number;
  /** Where it starts, for a range. */
  from?: number;
  shown: string;
  lit?: boolean;
}

/** Horizontal bars from one zero line. The text is real text; only the bars are hidden. */
function Bars({ bars, max }: { bars: readonly Bar[]; max: number }) {
  return (
    <ul className="space-y-3 text-sm">
      {bars.map(({ name, value, from = 0, shown, lit }) => (
        <li key={name} className="sm:grid sm:grid-cols-[11rem_1fr] sm:items-center sm:gap-3">
          <span className="block text-fg-muted">{name}</span>
          <span className="mt-1 flex items-center gap-2 pe-28 sm:mt-0">
            <span
              aria-hidden="true"
              className={cx("h-4 shrink-0 rounded-e-sm", lit ? "bg-accent" : "bg-fg-subtle")}
              style={{
                marginInlineStart: `${String((from / max) * 100)}%`,
                width: `${String(((value - from) / max) * 100)}%`,
              }}
            />
            <span className="font-semibold whitespace-nowrap tabular-nums">{shown}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const AGE_GROUPS = [
  ["Under 10", 24],
  ["10–19", 40],
  ["20–29", 37],
  ["30–39", 32],
  ["40–49", 29],
  ["50–59", 26],
] as const;

function AgeColumns() {
  return (
    <ul className="flex items-end gap-2 sm:gap-4">
      {AGE_GROUPS.map(([age, wpm]) => (
        <li key={age} className="flex flex-1 flex-col-reverse items-center text-center">
          <span className="mt-2 text-xs text-fg-muted">{age}</span>
          <span
            aria-hidden="true"
            className={cx(
              "w-full max-w-14 rounded-t-sm",
              wpm === 40 ? "bg-accent" : "bg-fg-subtle",
            )}
            style={{ height: `${String(wpm * 4)}px` }}
          />
          <span className="mb-1 text-sm font-semibold tabular-nums">
            {wpm}
            <span className="sr-only"> wpm</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const HANDS = [
  { hand: "Left hand", fingers: FINGERS.slice(0, 4), thumb: "right" },
  { hand: "Right hand", fingers: FINGERS.slice(4), thumb: "left" },
] as const;
const FINGER_HEIGHT = { pinky: 62, ring: 86, middle: 96, index: 84 } as const;
const FINGER_NAME = { pinky: "Little", ring: "Ring", middle: "Middle", index: "Index" } as const;

/** Two simple hands in the keyboard's finger colours: the chart's key. */
function Hands() {
  return (
    <div className="mt-6 grid grid-cols-2 gap-4 sm:gap-10">
      {HANDS.map(({ hand, fingers, thumb }) => (
        <svg
          key={hand}
          role="img"
          aria-label={`${hand}: each finger in the colour of its keys`}
          viewBox="-10 0 260 200"
          className="mx-auto block h-auto w-full max-w-60"
        >
          {fingers.map((finger, index) => {
            const part = finger.split("-")[1] as keyof typeof FINGER_HEIGHT;
            const x = (thumb === "right" ? 8 : 48) + index * 46;
            const height = FINGER_HEIGHT[part];
            return (
              <g key={finger}>
                <text
                  x={x + 19}
                  y={112 - height}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={600}
                  fill="var(--tl-fg-muted)"
                >
                  {FINGER_NAME[part]}
                </text>
                <rect
                  x={x}
                  y={120 - height}
                  width={38}
                  height={height + 30}
                  rx={19}
                  fill={FINGER_TINT[finger]}
                />
              </g>
            );
          })}
          <rect
            x={thumb === "right" ? 184 : 18}
            y={118}
            width={38}
            height={70}
            rx={19}
            fill={FINGER_TINT.thumb}
            transform={thumb === "right" ? "rotate(38 203 153)" : "rotate(-38 37 153)"}
          />
          <rect
            x={thumb === "right" ? 8 : 48}
            y={128}
            width={176}
            height={66}
            rx={26}
            fill="var(--tl-surface-muted)"
            stroke="var(--tl-border)"
          />
          <text
            x={thumb === "right" ? 96 : 136}
            y={166}
            textAnchor="middle"
            fontSize={15}
            fontWeight={600}
            fill="var(--tl-fg-muted)"
          >
            {hand}
          </text>
        </svg>
      ))}
    </div>
  );
}

const isLetter = ({ id }: FigureKey) => /^[a-z]$/.test(id);
const WEEKS: readonly { title: string; lit: (key: FigureKey) => boolean }[] = [
  { title: "Week 1: home row", lit: (key) => key.row === 2 && (isLetter(key) || key.id === ";") },
  { title: "Week 2: top row", lit: (key) => key.row === 1 && isLetter(key) },
  { title: "Week 3: bottom row", lit: (key) => key.row === 3 && isLetter(key) },
  {
    title: "Week 4: capitals and punctuation",
    lit: (key) => key.label === "Shift" || [",", ".", "/", ";", "'"].includes(key.id),
  },
];

function WeekKeyboards() {
  return (
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
      {WEEKS.map(({ title, lit }) => (
        <div key={title}>
          <p className="mb-2 text-sm font-semibold">{title}</p>
          <KeyboardFigure
            label={`Keyboard with the keys of ${title.toLowerCase()} lit`}
            tone={(key) => (lit(key) ? "lit" : "quiet")}
          />
        </div>
      ))}
    </div>
  );
}

/** Each mistake as it looks on screen: what was meant, and what was typed. */
const MISTAKES = [
  { name: "Neighbouring key", meant: "tree", typed: "rree", wrong: [0] },
  { name: "Swapped letters", meant: "the", typed: "hte", wrong: [0, 1] },
  { name: "Other hand", meant: "like", typed: "lide", wrong: [2] },
  { name: "Doubled letter", meant: "note", typed: "notte", wrong: [3] },
  { name: "Missing letter", meant: "word", typed: "w_rd", wrong: [1] },
  { name: "Late Shift", meant: "The", typed: "THe", wrong: [1] },
] as const;

function Mistakes() {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {MISTAKES.map(({ name, meant, typed, wrong }) => (
        <li key={name} className="rounded-md bg-surface-muted px-3 py-3 text-center">
          <span className="block text-xs text-fg-muted">{name}</span>
          <span className="mt-1 block font-mono text-2xl font-semibold">
            {Array.from(typed).map((letter, index) => (
              <span
                key={index}
                className={
                  (wrong as readonly number[]).includes(index)
                    ? "text-error underline decoration-2 underline-offset-4"
                    : undefined
                }
              >
                {letter}
              </span>
            ))}
          </span>
          <span className="mt-1 block text-xs text-fg-muted">for “{meant}”</span>
        </li>
      ))}
    </ul>
  );
}

const SESSION = [
  { minutes: 3, name: "Easy words" },
  { minutes: 8, name: "Your slowest keys", lit: true },
  { minutes: 4, name: "Full speed" },
];

function Session() {
  return (
    <ul className="flex gap-0.5 text-sm">
      {SESSION.map(({ minutes, name, lit }) => (
        <li key={name} style={{ flex: `${String(minutes)} 1 0` }} className="min-w-0">
          <span
            aria-hidden="true"
            className={cx("block h-6 rounded-xs", lit ? "bg-accent" : "bg-fg-subtle")}
          />
          <span className="mt-2 block font-semibold">{minutes} min</span>
          <span className="block text-xs text-fg-muted sm:text-sm">{name}</span>
        </li>
      ))}
    </ul>
  );
}

const PAD_FINGER = {
  "right-index": "Index",
  "right-middle": "Middle",
  "right-ring": "Ring",
} as const;

/** The keypad's home position: 4, 5 and 6 lit, each column headed by its finger. */
function Keypad() {
  return (
    <svg
      role="img"
      aria-label="Numeric keypad with the home keys 4, 5 and 6 lit: index finger on 4, middle on 5, ring on 6"
      viewBox="0 0 208 292"
      className="mx-auto block h-auto w-full max-w-52"
    >
      {Object.values(PAD_FINGER).map((name, index) => (
        <text
          key={name}
          x={24 + index * 52}
          y={14}
          textAnchor="middle"
          fontSize={14}
          fontWeight={600}
          fill="var(--tl-fg-muted)"
        >
          {name}
        </text>
      ))}
      {NUMPAD_KEYS.map(({ label, column, row, columnSpan = 1, rowSpan = 1 }) => {
        const lit = ["4", "5", "6"].includes(label);
        const x = (column - 1) * 52 + 1;
        const y = 26 + (row - 1) * 52;
        const width = columnSpan * 52 - 6;
        const height = rowSpan * 52 - 6;
        return (
          <g key={label}>
            <rect
              x={x}
              y={y}
              width={width}
              height={height}
              rx={8}
              fill={lit ? "var(--tl-accent)" : "var(--tl-surface-muted)"}
              stroke={lit ? "none" : "var(--tl-border)"}
            />
            <text
              x={x + width / 2}
              y={y + height / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={label.length > 1 ? 13 : 19}
              fontWeight={600}
              fill={lit ? "var(--tl-accent-fg)" : "var(--tl-fg-muted)"}
            >
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const FIGURES: Record<FigureId, { caption: string; draw: () => ReactNode }> = {
  "speed-ranges": {
    caption: "How typing speeds compare, in words per minute. The average is from the study above.",
    draw: () => (
      <Bars
        max={120}
        bars={[
          { name: "Below average", value: 30, shown: "30 wpm" },
          { name: "Average", value: 52, shown: "52 wpm", lit: true },
          { name: "Good", value: 60, shown: "60 wpm" },
          { name: "Fast", value: 80, shown: "80 wpm" },
          { name: "Very fast", value: 100, shown: "100 wpm" },
          { name: "Exceptional", value: 120, shown: "120 wpm" },
        ]}
      />
    ),
  },
  "daily-session": {
    caption: "Fifteen minutes a day: most of the time goes to the keys that slow you down.",
    draw: () => <Session />,
  },
  "mistake-patterns": {
    caption: "What each kind of mistake looks like. The wrong letters are underlined.",
    draw: () => <Mistakes />,
  },
  "weekly-keys": {
    caption: "The keys to learn each week. Keep using the earlier ones as you add more.",
    draw: () => <WeekKeyboards />,
  },
  "find-f-and-j": {
    caption: "F and J, the two keys with a ridge, are the only ones you need to find by touch.",
    draw: () => (
      <KeyboardFigure
        label="Keyboard with only F and J lit"
        tone={({ id }) => (id === "f" || id === "j" ? "lit" : "quiet")}
      />
    ),
  },
  "finger-chart": {
    caption: "Each key has the colour of the finger that presses it, on a US QWERTY keyboard.",
    draw: () => (
      <>
        <KeyboardFigure
          label="US QWERTY keyboard with every key coloured by finger, as listed in the table below"
          tone={() => "finger"}
          allLabels
        />
        <Hands />
      </>
    ),
  },
  "record-speeds": {
    caption:
      "The records beside an average typist, in words per minute. The tests had different lengths and rules.",
    draw: () => (
      <Bars
        max={319}
        bars={[
          { name: "rocket, 15 seconds", value: 318.99, shown: "318.99", lit: true },
          { name: "saerith, 60 seconds", value: 288.4, shown: "288.40" },
          { name: "Pajunas, 1 minute", value: 216, shown: "216" },
          { name: "Ermolin, one race", value: 210.4, shown: "210.40" },
          { name: "Tangora, 1 hour", value: 147, shown: "147" },
          { name: "Average typist", value: 52, shown: "52" },
        ]}
      />
    ),
  },
  "job-speeds": {
    caption: "Published minimum speeds for typed text, in words per minute.",
    draw: () => (
      <Bars
        max={40}
        bars={[
          { name: "Data transcriber (US)", value: 25, shown: "20 or 25 wpm" },
          { name: "New York State", value: 30, shown: "30 wpm" },
          { name: "Clerk-typist (US)", value: 40, shown: "40 wpm", lit: true },
        ]}
      />
    ),
  },
  "keypad-home": {
    caption: "The home position on a numeric keypad. The 5 usually has a raised dot.",
    draw: () => <Keypad />,
  },
  "speed-by-age": {
    caption: "Average speed on a phone by age, in words per minute (37,000 volunteers, 2019).",
    draw: () => <AgeColumns />,
  },
  "grade-targets": {
    caption: "Typing.com's suggested range for each school stage, in words per minute.",
    draw: () => (
      <Bars
        max={40}
        bars={[
          { name: "Kindergarten", from: 2, value: 5, shown: "2–5 wpm" },
          { name: "1st grade", from: 5, value: 7, shown: "5–7 wpm" },
          { name: "2nd grade", from: 7, value: 10, shown: "7–10 wpm" },
          { name: "3rd to 5th grade", from: 8, value: 20, shown: "8–20 wpm" },
          { name: "6th to 8th grade", from: 20, value: 30, shown: "20–30 wpm" },
          { name: "9th to 12th grade", from: 30, value: 40, shown: "30–40 wpm" },
        ]}
      />
    ),
  },
};

/** A guide's picture with its caption. */
export function GuideFigure({ id }: { id: FigureId }) {
  const { caption, draw } = FIGURES[id];
  return (
    <figure className="mt-5 rounded-lg border border-border bg-surface p-4 sm:p-6">
      {draw()}
      <figcaption className="mt-5 text-sm text-pretty text-fg-muted">{caption}</figcaption>
    </figure>
  );
}

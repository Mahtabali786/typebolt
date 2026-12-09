"use client";

import {
  BACKGROUND_PATTERNS,
  type BackgroundPattern,
  DEFAULT_TYPING_DISPLAY,
  TYPING_DISPLAY_LIMITS,
  TYPING_FONTS,
  TYPING_THEMES,
  type CaretBlink,
  type CaretEffect,
  type CaretStyle,
  type RaceAnimation,
  type RaceCharacter,
  type TextWidth,
  type TypingDisplay,
  type TypingFont,
} from "@typinglab/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Toggle } from "@/components/ui/toggle";
import { useAuth } from "@/features/auth/api";
import { RaceCharacterFigure } from "@/features/multiplayer/components/race-character";
import { cx } from "@/lib/cx";

import { FONT_GROUPS, TYPING_FONT_INFO, typingTextStyle } from "../lib/fonts";
import { useMotion } from "../lib/motion";
import { patternLayer, TYPING_THEME_INFO } from "../lib/themes";

/**
 * The look-and-feel controls of the typing test (theme, font, caret, motion, live stats),
 * shared by the test's settings pop-up and Settings → Typing. Each section reads the
 * current values and sends partial changes; where they are stored is the caller's concern.
 */

export interface LookValues {
  caretStyle: CaretStyle;
  smoothCaret: boolean;
  display: TypingDisplay;
}

export interface LookPatch {
  caretStyle?: CaretStyle;
  smoothCaret?: boolean;
  display?: Partial<TypingDisplay>;
}

export interface LookSectionProps {
  value: LookValues;
  update: (patch: LookPatch) => void;
}

export function LookRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-xs text-fg-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/**
 * A slider that previews while dragging and saves once it settles, so a drag doesn't send
 * dozens of saves.
 */
export function SettledSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  onSettle,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onSettle: (value: number) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  if (synced !== value) {
    // The saved value changed elsewhere (another tab, a reset): follow it.
    setSynced(value);
    setDraft(value);
  }
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={draft}
        aria-label={label}
        aria-valuetext={format(draft)}
        onChange={(event) => {
          const next = Number(event.target.value);
          setDraft(next);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            onSettle(next);
          }, 250);
        }}
        className="w-40 accent-(--color-accent)"
      />
      <span className="w-12 text-end text-sm text-fg-muted tabular-nums">{format(draft)}</span>
    </div>
  );
}

/** The theme's accent as a hex colour (the site theme reads it from the page). */
function themeAccentHex(theme: TypingDisplay["theme"]): string {
  const accent = TYPING_THEME_INFO[theme].accent;
  if (accent.startsWith("#")) return accent;
  if (typeof window === "undefined") return "#3040f4";
  const value = getComputedStyle(document.documentElement).getPropertyValue("--tl-accent").trim();
  return /^#[0-9a-f]{6}$/i.test(value) ? value : "#3040f4";
}

// --- Theme -----------------------------------------------------------------------------------

export function ThemeSection({ value, update }: LookSectionProps) {
  const { display } = value;
  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {TYPING_THEMES.map((theme) => {
          const info = TYPING_THEME_INFO[theme];
          const selected = display.theme === theme;
          return (
            <button
              key={theme}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={info.label}
              onClick={() => {
                update({ display: { theme } });
              }}
              className={cx(
                "group flex flex-col gap-2 rounded-2xl p-2 text-start transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] hover:-translate-y-0.5 motion-reduce:transition-none",
                selected ? "ring-2 ring-accent" : "ring-1 ring-border",
              )}
            >
              <span
                aria-hidden="true"
                className="flex h-14 items-center gap-1.5 rounded-xl px-2.5"
                style={{ background: info.background }}
              >
                <span
                  className="flex h-8 flex-1 items-center rounded-lg px-2 font-mono text-xs"
                  style={{ background: info.card, color: info.text }}
                >
                  abc
                  <span
                    className="ms-0.5 inline-block h-3.5 w-0.5 rounded-full"
                    style={{ background: info.accent }}
                  />
                </span>
              </span>
              <span className="px-1 text-xs font-medium">{info.label}</span>
            </button>
          );
        })}
      </div>
      <div className="divide-y divide-border">
        <LookRow label="Accent colour" hint="Caret, highlights and the next key.">
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Accent colour"
              // Without a custom colour, start from the theme's own accent.
              value={display.accent ?? themeAccentHex(display.theme)}
              onChange={(event) => {
                update({ display: { accent: event.target.value } });
              }}
              className="size-9 cursor-pointer rounded-full border border-border bg-transparent p-0.5"
            />
            {display.accent && (
              <button
                type="button"
                onClick={() => {
                  update({ display: { accent: null } });
                }}
                className="rounded-full px-3 py-1.5 text-xs text-fg-muted ring-1 ring-border hover:text-fg"
              >
                Use the theme&apos;s
              </button>
            )}
          </div>
        </LookRow>
        <LookRow
          label="Background pattern"
          hint="A still pattern behind the test, in the theme's colours."
        >
          <Toggle
            label="Background pattern"
            checked={display.backgroundPattern}
            onChange={(backgroundPattern) => {
              update({ display: { backgroundPattern } });
            }}
          />
        </LookRow>
        {display.backgroundPattern && (
          <PatternPicker
            style={display.patternStyle}
            strength={display.patternStrength}
            update={update}
          />
        )}
      </div>
    </div>
  );
}

// --- Font and text ---------------------------------------------------------------------------

const WIDTHS: readonly { value: TextWidth; label: string }[] = [
  { value: "narrow", label: "Narrow" },
  { value: "normal", label: "Normal" },
  { value: "wide", label: "Wide" },
];

export function FontSection({ value, update }: LookSectionProps) {
  const { display } = value;
  const limits = TYPING_DISPLAY_LIMITS;
  // The font being tried: shown in the preview, applied only on "Use this font".
  const [trying, setTrying] = useState<TypingFont | null>(null);
  const shown = trying ?? display.font;
  const shownInfo = TYPING_FONT_INFO[shown];
  const typography = {
    font: DEFAULT_TYPING_DISPLAY.font,
    fontSize: DEFAULT_TYPING_DISPLAY.fontSize,
    fontWeight: DEFAULT_TYPING_DISPLAY.fontWeight,
    lineHeight: DEFAULT_TYPING_DISPLAY.lineHeight,
    letterSpacing: DEFAULT_TYPING_DISPLAY.letterSpacing,
    wordSpacing: DEFAULT_TYPING_DISPLAY.wordSpacing,
  };
  const isDefault = (Object.keys(typography) as (keyof typeof typography)[]).every(
    (key) => display[key] === typography[key],
  );
  return (
    <div className="flex flex-col gap-4">
      {/* Live preview: the chosen size, weight and spacing, in the font being tried. */}
      <div className="sticky top-0 z-10 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-border">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-fg-muted">
            <span className="font-medium text-fg">{shownInfo.label}</span>
            {shownInfo.mono ? " · monospaced" : " · proportional"}
            {trying && trying !== display.font ? " · preview" : ""}
          </p>
          {trying && trying !== display.font && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setTrying(null);
                }}
                className="rounded-full px-3 py-1 text-xs font-medium text-fg-muted ring-1 ring-border hover:text-fg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  update({ display: { font: trying } });
                  setTrying(null);
                }}
                className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-fg"
              >
                Use this font
              </button>
            </div>
          )}
        </div>
        <p
          aria-hidden="true"
          className="mt-3 overflow-hidden text-fg"
          style={{
            ...typingTextStyle({ ...display, font: shown }),
            fontSize: `clamp(15px, 4.5vw, ${String(display.fontSize)}px)`,
            lineHeight: display.lineHeight,
            maxHeight: `${String(display.lineHeight * 2)}em`,
          }}
        >
          <span className="text-fg">the quick brown fox </span>
          <span className="text-error underline">jumsp</span>
          <span className="text-fg-subtle"> over the lazy dog 1234567890 {"{ } ( ) ; ="}</span>
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {FONT_GROUPS.map((group) => {
          const fonts = TYPING_FONTS.filter((font) => TYPING_FONT_INFO[font].group === group);
          return (
            <div key={group}>
              <p className="pb-1.5 text-xs font-medium text-fg-muted">
                {group}
                {group === "Monospace & developer" && (
                  <span className="ms-2 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                    Recommended
                  </span>
                )}
              </p>
              <div
                role="radiogroup"
                aria-label={`${group} fonts`}
                className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
              >
                {fonts.map((font) => {
                  const info = TYPING_FONT_INFO[font];
                  const selected = display.font === font;
                  return (
                    <button
                      key={font}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setTrying(font === display.font ? null : font);
                      }}
                      className={cx(
                        "rounded-lg px-2.5 py-2 text-start text-sm transition-colors",
                        selected
                          ? "bg-accent-soft font-medium ring-2 ring-accent"
                          : trying === font
                            ? "ring-2 ring-accent/50"
                            : "ring-1 ring-border hover:bg-surface-muted",
                      )}
                    >
                      {info.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="divide-y divide-border">
        <LookRow label="Text size">
          <SettledSlider
            label="Text size"
            value={display.fontSize}
            min={limits.fontSize.min}
            max={limits.fontSize.max}
            step={1}
            format={(size) => `${String(size)} px`}
            onSettle={(fontSize) => {
              update({ display: { fontSize } });
            }}
          />
        </LookRow>
        <LookRow label="Line height">
          <SettledSlider
            label="Line height"
            value={display.lineHeight}
            min={limits.lineHeight.min}
            max={limits.lineHeight.max}
            step={0.05}
            format={(height) => height.toFixed(2)}
            onSettle={(lineHeight) => {
              update({ display: { lineHeight } });
            }}
          />
        </LookRow>
        <LookRow
          label="Font weight"
          hint={
            TYPING_FONT_INFO[display.font].singleWeight ? "This font has one weight." : undefined
          }
        >
          <SettledSlider
            label="Font weight"
            value={display.fontWeight}
            min={limits.fontWeight.min}
            max={limits.fontWeight.max}
            step={100}
            format={(weight) => String(weight)}
            onSettle={(fontWeight) => {
              update({ display: { fontWeight } });
            }}
          />
        </LookRow>
        <LookRow label="Letter spacing" hint="Space between characters.">
          <SettledSlider
            label="Letter spacing"
            value={display.letterSpacing}
            min={limits.letterSpacing.min}
            max={limits.letterSpacing.max}
            step={0.01}
            format={(spacing) => `${spacing.toFixed(2)} em`}
            onSettle={(letterSpacing) => {
              update({ display: { letterSpacing } });
            }}
          />
        </LookRow>
        <LookRow label="Word spacing" hint="Extra space between words.">
          <SettledSlider
            label="Word spacing"
            value={display.wordSpacing}
            min={limits.wordSpacing.min}
            max={limits.wordSpacing.max}
            step={0.05}
            format={(spacing) => `${spacing.toFixed(2)} em`}
            onSettle={(wordSpacing) => {
              update({ display: { wordSpacing } });
            }}
          />
        </LookRow>
        <LookRow label="Visible lines">
          <SegmentedControl
            label="Visible lines"
            options={[2, 3, 4, 5, 6].map((lines) => ({
              value: String(lines),
              label: String(lines),
            }))}
            value={String(display.visibleLines)}
            onChange={(lines) => {
              update({ display: { visibleLines: Number(lines) } });
            }}
          />
        </LookRow>
        <LookRow label="Text width">
          <SegmentedControl
            label="Text width"
            options={WIDTHS}
            value={display.textWidth}
            onChange={(textWidth) => {
              update({ display: { textWidth } });
            }}
          />
        </LookRow>
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          disabled={isDefault}
          onClick={() => {
            setTrying(null);
            update({ display: typography });
          }}
          className="text-xs font-medium text-fg-muted hover:text-fg disabled:opacity-40"
        >
          Reset font to default
        </button>
      </div>
    </div>
  );
}

// --- Caret -----------------------------------------------------------------------------------

const CARETS: readonly { value: CaretStyle; label: string }[] = [
  { value: "BAR", label: "Bar" },
  { value: "BLOCK", label: "Block" },
  { value: "UNDERLINE", label: "Underline" },
  { value: "OFF", label: "Off" },
];
const BLINKS: readonly { value: CaretBlink; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "slow", label: "Slow" },
  { value: "normal", label: "Normal" },
  { value: "fast", label: "Fast" },
];

function CaretSample({ style }: { style: CaretStyle }) {
  return (
    <span aria-hidden="true" className="relative inline-flex font-mono text-sm">
      a
      <span className="relative">
        {style === "BAR" && (
          <span className="absolute inset-y-0.5 -start-px w-0.5 rounded-full bg-accent" />
        )}
        {style === "BLOCK" && <span className="absolute inset-0 rounded-sm bg-accent/30" />}
        {style === "UNDERLINE" && (
          <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-accent" />
        )}
        b
      </span>
      c
    </span>
  );
}

export const CARET_EFFECT_OPTIONS: readonly { value: CaretEffect; label: string }[] = [
  { value: "classic", label: "Classic" },
  { value: "thin", label: "Thin line" },
  { value: "soft-glow", label: "Soft glow" },
  { value: "pulse", label: "Pulse" },
  { value: "neon", label: "Neon" },
  { value: "gradient", label: "Gradient glow" },
  { value: "flame", label: "Flame" },
  { value: "blue-flame", label: "Blue flame" },
  { value: "electric", label: "Electric" },
  { value: "cyberpunk", label: "Cyberpunk" },
  { value: "comet", label: "Comet" },
];

/** A live sample of an effect: the same caret element and styles as the test uses. */
function EffectSample({
  effect,
  shape,
  still,
}: {
  effect: CaretEffect;
  shape: CaretStyle;
  still: boolean;
}) {
  const box =
    shape === "UNDERLINE"
      ? { left: "0.62em", bottom: "0.1em", width: "0.62em", height: effect === "thin" ? 1 : 2 }
      : shape === "BLOCK"
        ? { left: "0.62em", top: "0.2em", width: "0.62em", height: "1.15em", opacity: 0.35 }
        : {
            left: "calc(0.62em - 1px)",
            top: "0.25em",
            width: effect === "thin" ? 1 : 2,
            height: "1.1em",
          };
  return (
    <span
      aria-hidden="true"
      className="relative inline-block font-mono text-lg leading-[1.6] text-fg"
    >
      <span className="text-fg">a</span>
      <span className="text-fg-subtle">bc</span>
      <span
        className={cx("tl-caret absolute", shape === "BLOCK" ? "rounded-[0.15em]" : "rounded-full")}
        data-fx={effect}
        data-shape={shape === "OFF" ? "BAR" : shape}
        data-still={still ? "" : undefined}
        style={box}
      />
    </span>
  );
}

export function CaretSection({ value, update }: LookSectionProps) {
  const still = useMotion(value.display) === null;
  const shape = value.caretStyle === "OFF" ? "BAR" : value.caretStyle;
  return (
    <div className="divide-y divide-border">
      <div role="radiogroup" aria-label="Caret style" className="grid grid-cols-4 gap-2 pb-3">
        {CARETS.map((caret) => {
          const selected = value.caretStyle === caret.value;
          return (
            <button
              key={caret.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                update({ caretStyle: caret.value });
              }}
              className={cx(
                "flex flex-col items-center gap-1.5 rounded-xl py-2.5 text-xs transition-colors",
                selected
                  ? "bg-accent-soft ring-2 ring-accent"
                  : "ring-1 ring-border hover:bg-surface-muted",
              )}
            >
              <CaretSample style={caret.value} />
              {caret.label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-2 py-3">
        <p className="text-sm font-medium">Effect</p>
        <div
          role="radiogroup"
          aria-label="Caret effect"
          className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2"
        >
          {CARET_EFFECT_OPTIONS.map((effect) => {
            const selected = value.display.caretEffect === effect.value;
            return (
              <button
                key={effect.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={value.caretStyle === "OFF"}
                onClick={() => {
                  update({ display: { caretEffect: effect.value } });
                }}
                className={cx(
                  "flex flex-col items-center gap-1 rounded-xl px-1 pt-2 pb-1.5 text-[11px] transition-colors disabled:opacity-50",
                  selected
                    ? "bg-accent-soft ring-2 ring-accent"
                    : "ring-1 ring-border hover:bg-surface-muted",
                )}
              >
                <EffectSample effect={effect.value} shape={shape} still={still} />
                {effect.label}
              </button>
            );
          })}
        </div>
        {value.caretStyle === "OFF" && (
          <p className="text-xs text-fg-muted">Pick a caret shape to use an effect.</p>
        )}
      </div>
      <LookRow label="Smooth caret" hint="Glides from letter to letter instead of jumping.">
        <Toggle
          label="Smooth caret"
          checked={value.smoothCaret}
          onChange={(smoothCaret) => {
            update({ smoothCaret });
          }}
        />
      </LookRow>
      <LookRow label="Blink before you start" hint="The caret never blinks while you type.">
        <SegmentedControl
          label="Caret blink"
          options={BLINKS}
          value={value.display.caretBlink}
          onChange={(caretBlink) => {
            update({ display: { caretBlink } });
          }}
        />
      </LookRow>
    </div>
  );
}

// --- Race --------------------------------------------------------------------------------------

const CHARACTERS: readonly { value: RaceCharacter; label: string }[] = [
  { value: "runner", label: "Runner" },
  { value: "fox", label: "Fox" },
  { value: "robot", label: "Robot" },
  { value: "rocket", label: "Rocket" },
  { value: "avatar", label: "Profile picture" },
];
const RACE_ANIMATION_OPTIONS: readonly { value: RaceAnimation; label: string }[] = [
  { value: "smooth", label: "Smooth" },
  { value: "bouncy", label: "Bouncy" },
  { value: "minimal", label: "Minimal" },
];

/**
 * Race look: the character everyone sees you race as, how racers move on your screen, and
 * the track's effects. Previews run the real characters.
 */
export function RaceSection({ value, update }: LookSectionProps) {
  const { user } = useAuth();
  const name = user?.displayName ?? "You";
  const avatarUrl = user?.avatarUrl ?? null;
  const { display } = value;
  const still = useMotion(display) === null;
  const animation = still ? "minimal" : display.raceAnimation;
  return (
    <div className="divide-y divide-border">
      <div className="flex flex-col gap-2 pb-3">
        <div>
          <p className="text-sm font-medium">Character</p>
          <p className="text-xs text-fg-muted">
            Everyone in your races sees you as this, in your own colour.
          </p>
        </div>
        <div
          role="radiogroup"
          aria-label="Race character"
          className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2"
        >
          {CHARACTERS.map((character) => {
            const selected = display.raceCharacter === character.value;
            return (
              <button
                key={character.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  update({ display: { raceCharacter: character.value } });
                }}
                className={cx(
                  "flex flex-col items-center gap-1 rounded-xl px-1 pt-2 pb-1.5 text-[11px] transition-colors",
                  selected
                    ? "bg-accent-soft ring-2 ring-accent"
                    : "ring-1 ring-border hover:bg-surface-muted",
                )}
              >
                <RaceCharacterFigure
                  character={character.value}
                  name={name}
                  avatarUrl={avatarUrl}
                  pose={selected ? "run" : "idle"}
                  wpm={70}
                  animation={animation}
                  dust={display.raceDust}
                  speedLines={display.raceSpeedLines}
                  size={3}
                />
                {character.label}
              </button>
            );
          })}
        </div>
      </div>
      <LookRow
        label="Animation"
        hint="How racers move on your screen. Minimal glides without a run cycle."
      >
        <SegmentedControl
          label="Race animation"
          options={RACE_ANIMATION_OPTIONS}
          value={display.raceAnimation}
          onChange={(raceAnimation) => {
            update({ display: { raceAnimation } });
          }}
        />
      </LookRow>
      <LookRow label="Trail" hint="A soft trail over the distance each racer has covered.">
        <Toggle
          label="Trail"
          checked={display.raceTrail}
          onChange={(raceTrail) => {
            update({ display: { raceTrail } });
          }}
        />
      </LookRow>
      <LookRow label="Dust" hint="Little puffs behind running feet.">
        <Toggle
          label="Dust"
          checked={display.raceDust}
          onChange={(raceDust) => {
            update({ display: { raceDust } });
          }}
        />
      </LookRow>
      <LookRow label="Speed lines" hint="Streaks behind racers going faster than 45 wpm.">
        <Toggle
          label="Speed lines"
          checked={display.raceSpeedLines}
          onChange={(raceSpeedLines) => {
            update({ display: { raceSpeedLines } });
          }}
        />
      </LookRow>
      {still && (
        <p className="py-3 text-xs text-fg-muted">
          Motion is off (here or in your system settings): racers glide in a still pose.
        </p>
      )}
    </div>
  );
}

// --- Live stats ------------------------------------------------------------------------------

const STATS: readonly { key: keyof TypingDisplay & `show${string}`; label: string }[] = [
  { key: "showTimer", label: "Time or words left" },
  { key: "showWpm", label: "Live words per minute" },
  { key: "showAccuracy", label: "Live accuracy" },
  { key: "showStreak", label: "Streak (correct keys in a row)" },
  { key: "showProgress", label: "Progress bar" },
];

export function StatsSection({ value, update }: LookSectionProps) {
  return (
    <div className="divide-y divide-border">
      {STATS.map((stat) => (
        <LookRow key={stat.key} label={stat.label}>
          <Toggle
            label={stat.label}
            checked={value.display[stat.key]}
            onChange={(checked) => {
              update({ display: { [stat.key]: checked } });
            }}
          />
        </LookRow>
      ))}
      <LookRow
        label="Pace caret"
        hint="A faint second caret that moves at your personal best for this test, to race against."
      >
        <Toggle
          label="Pace caret"
          checked={value.display.paceCaret}
          onChange={(paceCaret) => {
            update({ display: { paceCaret } });
          }}
        />
      </LookRow>
      <LookRow label="Show keyboard" hint="The keyboard under the test. Off by default.">
        <Toggle
          label="Show keyboard"
          checked={value.display.showKeyboard}
          onChange={(showKeyboard) => {
            update({ display: { showKeyboard } });
          }}
        />
      </LookRow>
      <LookRow label="Finger colours" hint="Tint each key on the keyboard guide by its finger.">
        <Toggle
          label="Finger colours"
          checked={value.display.fingerColors}
          onChange={(fingerColors) => {
            update({ display: { fingerColors } });
          }}
        />
      </LookRow>
    </div>
  );
}

const PATTERN_LABEL: Record<BackgroundPattern, string> = {
  dots: "Dots",
  grid: "Grid",
  blueprint: "Blueprint",
  diagonal: "Diagonal",
  crosshatch: "Crosshatch",
  hexagons: "Hexagons",
  topography: "Topography",
  waves: "Waves",
  circuit: "Circuit",
  grain: "Grain",
};

/** The pattern styles as small live swatches, and how strongly the chosen one shows. */
function PatternPicker({
  style,
  strength,
  update,
}: {
  style: BackgroundPattern;
  strength: number;
  update: (patch: { display: Partial<TypingDisplay> }) => void;
}) {
  const limits = TYPING_DISPLAY_LIMITS.patternStrength;
  return (
    <div className="flex flex-col gap-3 py-3">
      <div role="radiogroup" aria-label="Pattern style" className="grid grid-cols-5 gap-2">
        {BACKGROUND_PATTERNS.map((pattern) => {
          const selected = pattern === style;
          const layer = patternLayer({
            backgroundPattern: true,
            patternStyle: pattern,
            patternStrength: Math.max(strength, 60),
          });
          return (
            <button
              key={pattern}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                update({ display: { patternStyle: pattern } });
              }}
              className={cx(
                "flex flex-col items-center gap-1 rounded-xl p-1.5 text-[11px] ring-1 transition-colors",
                selected
                  ? "text-fg ring-2 ring-accent"
                  : "text-fg-muted ring-border hover:text-fg hover:ring-fg-subtle",
              )}
            >
              <span className="relative isolate block h-10 w-full overflow-hidden rounded-lg bg-bg">
                <span
                  aria-hidden="true"
                  className="tl-pattern"
                  data-pattern={pattern}
                  style={layer?.style}
                />
              </span>
              {PATTERN_LABEL[pattern]}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm">Pattern strength</span>
        <SettledSlider
          label="Pattern strength"
          value={strength}
          min={limits.min}
          max={limits.max}
          step={5}
          format={(value) => `${String(value)}%`}
          onSettle={(patternStrength) => {
            update({ display: { patternStrength } });
          }}
        />
      </div>
    </div>
  );
}

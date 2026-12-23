"use client";

import {
  BACKGROUND_PATTERNS,
  type BackgroundPattern,
  DEFAULT_TYPING_DISPLAY,
  TYPING_DISPLAY_LIMITS,
  TYPING_FONTS,
  TYPING_THEMES,
  CARET_FX_GROUPS,
  caretFxGroup,
  type CaretBlink,
  type CaretFx,
  type CaretFxGroup,
  type CaretStyle,
  type RaceAnimation,
  type RaceCharacter,
  type RaceSkin,
  RACE_SKIN_INFO,
  RACE_SKINS,
  type TextWidth,
  type TypingDisplay,
  type TypingFont,
  type TypingTheme,
} from "@typinglab/shared";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Toggle } from "@/components/ui/toggle";
import { useAuth } from "@/features/auth/api";
import { useRaceUnlocks } from "@/features/multiplayer/api";
import { RaceCharacterFigure } from "@/features/multiplayer/components/race-character";
import { cx } from "@/lib/cx";

import { FONT_GROUPS, TYPING_FONT_INFO, typingTextStyle } from "../lib/fonts";
import { useMotion } from "../lib/motion";
import { patternLayer, TYPING_THEME_INFO, TYPING_THEME_SCHEME } from "../lib/themes";
import { CaretFxLayers } from "./typing-surface";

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

/** The plain themes, shown together at the top of the gallery. */
const SIMPLE_THEMES: TypingTheme[] = ["light", "dark", "simple"];

/** The gallery: the site's own look and the plain themes first, then the rest by light and dark. */
const THEME_GROUPS: { label: string; themes: TypingTheme[] }[] = [
  { label: "Site", themes: ["app"] },
  { label: "Simple", themes: SIMPLE_THEMES },
  {
    label: "Light",
    themes: TYPING_THEMES.filter(
      (theme): theme is Exclude<TypingTheme, "app"> =>
        theme !== "app" && !SIMPLE_THEMES.includes(theme) && TYPING_THEME_SCHEME[theme] === "light",
    ),
  },
  {
    label: "Dark",
    themes: TYPING_THEMES.filter(
      (theme): theme is Exclude<TypingTheme, "app"> =>
        theme !== "app" && !SIMPLE_THEMES.includes(theme) && TYPING_THEME_SCHEME[theme] === "dark",
    ),
  },
];

/** One compact theme preview: its background, a line of text with the caret, and the name. */
function ThemeSwatch({
  theme,
  selected,
  onSelect,
}: {
  theme: TypingTheme;
  selected: boolean;
  onSelect: () => void;
}) {
  const info = TYPING_THEME_INFO[theme];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={info.label}
      title={info.label}
      onClick={onSelect}
      className={cx(
        "flex min-w-0 flex-col gap-1 rounded-lg p-1 text-start transition-[box-shadow,transform] duration-200 hover:-translate-y-px motion-reduce:transition-none",
        selected ? "ring-2 ring-accent" : "ring-1 ring-border hover:ring-fg-subtle",
      )}
    >
      <span
        aria-hidden="true"
        className="flex h-7 items-center gap-1 rounded-md px-1.5"
        style={{ background: info.background }}
      >
        <span
          className="flex h-4.5 flex-1 items-center rounded px-1 font-mono text-[10px] leading-none"
          style={{ background: info.card, color: info.text }}
        >
          abc
          <span
            className="ms-px inline-block h-2.5 w-0.5 rounded-full"
            style={{ background: info.accent }}
          />
        </span>
        <span className="size-2 shrink-0 rounded-full" style={{ background: info.accent }} />
      </span>
      <span className="truncate px-0.5 text-[11px] leading-tight font-medium">{info.label}</span>
    </button>
  );
}

export function ThemeSection({ value, update }: LookSectionProps) {
  const { display } = value;
  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Theme" className="flex flex-col gap-3">
        {THEME_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium tracking-wide text-fg-muted uppercase">
              {group.label}
            </span>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-1.5">
              {group.themes.map((theme) => (
                <ThemeSwatch
                  key={theme}
                  theme={theme}
                  selected={display.theme === theme}
                  onSelect={() => {
                    update({ display: { theme } });
                  }}
                />
              ))}
            </div>
          </div>
        ))}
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
          hint="A quiet backdrop over the whole page: drawn around the edges, faded in the middle."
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

/** Every caret effect with its name, in its group's order. */
export const CARET_FX_OPTIONS: readonly { value: CaretFx; label: string }[] = [
  { value: "none", label: "Plain caret" },
  { value: "flame-red", label: "Red flame" },
  { value: "flame-orange", label: "Orange flame" },
  { value: "flame-blue", label: "Blue flame" },
  { value: "flame-purple", label: "Purple flame" },
  { value: "flame-white", label: "White flame" },
  { value: "flame-rainbow", label: "Rainbow flame" },
  { value: "spark", label: "Electric spark" },
  { value: "lightning", label: "Lightning bolt" },
  { value: "neon", label: "Neon energy" },
  { value: "pulse", label: "Electric pulse" },
  { value: "trail", label: "Particle trail" },
  { value: "rainbow", label: "Rainbow glow" },
  { value: "firefly", label: "Firefly" },
  { value: "plasma", label: "Plasma orb" },
];
const FX_LABEL = Object.fromEntries(CARET_FX_OPTIONS.map((option) => [option.value, option.label]));
const FX_GROUPS: readonly { value: CaretFxGroup | "plain"; label: string }[] = [
  { value: "plain", label: "Plain" },
  { value: "flame", label: "Flame" },
  { value: "energy", label: "Energy" },
  { value: "special", label: "Special" },
];
const LEVEL_NAMES: Record<CaretFxGroup, readonly [string, string, string, string]> = {
  flame: ["Small", "Medium", "Large", "Intense"],
  energy: ["Faint", "Charged", "Surging", "Overload"],
  special: ["Soft", "Bright", "Vivid", "Brilliant"],
};

/**
 * A live sample of a caret effect at one level: the same caret element, layers and styles
 * as the test, beside a few letters.
 */
function FxSample({
  fx,
  level,
  intensity,
  still,
  size = "text-2xl",
}: {
  fx: CaretFx;
  level: number;
  intensity: number;
  still: boolean;
  size?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cx("relative inline-flex h-[2.2em] items-center font-mono leading-none", size)}
    >
      <span className="text-fg">a</span>
      <span className="relative inline-block w-[0.1em]">
        <span
          className="tl-caret absolute top-1/2 left-0 h-[1.2em] w-[0.1em] -translate-y-1/2 rounded-full"
          data-cfx={fx === "none" ? undefined : fx}
          data-level={fx === "none" ? undefined : level}
          data-shape="BAR"
          data-still={still ? "" : undefined}
          style={{ "--k": String(intensity / 100) } as CSSProperties}
        >
          {fx !== "none" && <CaretFxLayers />}
        </span>
      </span>
      <span className="text-fg-subtle">bc</span>
    </span>
  );
}

/** Speeds where levels 2, 3 and 4 begin, kept rising. */
export function ThresholdInputs({
  value,
  onChange,
}: {
  value: readonly [number, number, number];
  onChange: (thresholds: [number, number, number]) => void;
}) {
  const limits = TYPING_DISPLAY_LIMITS.caretFxThreshold;
  const [draft, setDraft] = useState<string[]>(() => value.map(String));
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    setSynced(value);
    setDraft(value.map(String));
  }
  const numbers = draft.map((text) => Number.parseInt(text, 10));
  const valid =
    numbers.every((n) => Number.isFinite(n) && n >= limits.min && n <= limits.max) &&
    (numbers[0] ?? 0) < (numbers[1] ?? 0) &&
    (numbers[1] ?? 0) < (numbers[2] ?? 0);
  const commit = () => {
    if (valid) onChange(numbers as [number, number, number]);
  };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-3 gap-2">
        {[2, 3, 4].map((level, index) => (
          <label key={level} className="flex flex-col gap-1 text-xs text-fg-muted">
            Level {level} from
            <span className="flex items-center gap-1.5">
              <input
                type="number"
                inputMode="numeric"
                min={limits.min}
                max={limits.max}
                value={draft[index] ?? ""}
                onChange={(event) => {
                  const next = [...draft];
                  next[index] = event.target.value;
                  setDraft(next);
                }}
                onBlur={commit}
                onKeyDown={(event) => {
                  if (event.key === "Enter") commit();
                }}
                className="h-8 w-full rounded-lg border border-border bg-surface px-2 text-sm text-fg tabular-nums"
              />
              <span>wpm</span>
            </span>
          </label>
        ))}
      </div>
      <p className={cx("text-xs", valid ? "text-fg-subtle" : "text-error")}>
        {valid
          ? `Level 1 below ${String(numbers[0])} wpm, level 4 from ${String(numbers[2])} wpm.`
          : `Each level must start higher than the one before (${String(limits.min)}–${String(limits.max)} wpm).`}
      </p>
    </div>
  );
}

/** The caret's effect: group, style (with live previews), its four levels and how they change. */
function CaretFxPanel({ value, update }: LookSectionProps) {
  const { display } = value;
  const still = useMotion(display) === null;
  const disabled = value.caretStyle === "OFF";
  const group = caretFxGroup(display.caretFx);
  const [shownGroup, setShownGroup] = useState<CaretFxGroup | "plain">(group ?? "plain");
  const styles = shownGroup === "plain" ? [] : CARET_FX_GROUPS[shownGroup];
  const thresholds = display.caretFxThresholds;
  const ranges = [
    `below ${String(thresholds[0])}`,
    `${String(thresholds[0])}–${String(thresholds[1])}`,
    `${String(thresholds[1])}–${String(thresholds[2])}`,
    `${String(thresholds[2])}+`,
  ];
  return (
    <div className="flex flex-col gap-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Caret effect</p>
          <p className="text-xs text-fg-muted">
            The caret takes the look, and grows with your speed.
          </p>
        </div>
        <SegmentedControl
          label="Caret effect group"
          options={FX_GROUPS}
          value={shownGroup}
          onChange={(next) => {
            setShownGroup(next);
            if (next === "plain") update({ display: { caretFx: "none" } });
            else if (caretFxGroup(display.caretFx) !== next) {
              update({ display: { caretFx: CARET_FX_GROUPS[next][0] } });
            }
          }}
        />
      </div>

      {shownGroup === "plain" ? (
        <LookRow label="Caret weight" hint="A plain caret, with no effect or animation.">
          <SegmentedControl
            label="Caret weight"
            options={[
              { value: "classic", label: "Regular" },
              { value: "thin", label: "Thin" },
            ]}
            value={display.caretEffect === "thin" ? "thin" : "classic"}
            onChange={(caretEffect) => {
              update({ display: { caretEffect } });
            }}
          />
        </LookRow>
      ) : (
        <>
          <div
            role="radiogroup"
            aria-label="Caret effect style"
            className={cx(
              "grid gap-2",
              styles.length > 4 ? "grid-cols-3 sm:grid-cols-6" : "grid-cols-2 sm:grid-cols-4",
            )}
          >
            {styles.map((fx) => {
              const selected = display.caretFx === fx;
              return (
                <button
                  key={fx}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => {
                    update({ display: { caretFx: fx } });
                  }}
                  className={cx(
                    "flex flex-col items-center gap-1 rounded-xl bg-bg px-1 pt-2 pb-1.5 text-[11px] transition-colors disabled:opacity-50",
                    selected ? "ring-2 ring-accent" : "ring-1 ring-border hover:ring-fg-subtle",
                  )}
                >
                  <FxSample fx={fx} level={3} intensity={display.caretFxIntensity} still={still} />
                  {FX_LABEL[fx]}
                </button>
              );
            })}
          </div>

          {group && (
            <div className="rounded-xl bg-bg p-3 ring-1 ring-border/60">
              <p className="mb-2 text-xs text-fg-muted">
                {FX_LABEL[display.caretFx]} at each level (wpm)
              </p>
              <div className="grid grid-cols-4 gap-2 text-center">
                {LEVEL_NAMES[group].map((name, index) => {
                  const level = index + 1;
                  const current = !display.caretFxAuto && display.caretFxLevel === level;
                  return (
                    <div
                      key={name}
                      className={cx(
                        "flex flex-col items-center gap-0.5 rounded-lg py-1.5",
                        current && "bg-accent-soft",
                      )}
                    >
                      <FxSample
                        fx={display.caretFx}
                        level={level}
                        intensity={display.caretFxIntensity}
                        still={still}
                        size="text-xl"
                      />
                      <span className="text-[11px] font-medium">
                        {level}. {name}
                      </span>
                      <span className="text-[10px] text-fg-subtle tabular-nums">
                        {display.caretFxAuto ? ranges[index] : current ? "fixed" : "\u00a0"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <LookRow
            label="Grow with typing speed"
            hint="Moves through the four levels as your live speed passes each threshold."
          >
            <Toggle
              label="Grow with typing speed"
              checked={display.caretFxAuto}
              onChange={(caretFxAuto) => {
                update({ display: { caretFxAuto } });
              }}
            />
          </LookRow>
          {display.caretFxAuto ? (
            <ThresholdInputs
              value={thresholds}
              onChange={(caretFxThresholds) => {
                update({ display: { caretFxThresholds } });
              }}
            />
          ) : (
            <LookRow label="Level" hint="Always shown at this level.">
              <SegmentedControl
                label="Caret effect level"
                options={[
                  { value: "1", label: "1" },
                  { value: "2", label: "2" },
                  { value: "3", label: "3" },
                  { value: "4", label: "4" },
                ]}
                value={String(display.caretFxLevel)}
                onChange={(level) => {
                  update({ display: { caretFxLevel: Number(level) } });
                }}
              />
            </LookRow>
          )}
          <LookRow label="Intensity" hint="How bright and large the effect is at every level.">
            <SettledSlider
              label="Caret effect intensity"
              value={display.caretFxIntensity}
              min={TYPING_DISPLAY_LIMITS.caretFxIntensity.min}
              max={TYPING_DISPLAY_LIMITS.caretFxIntensity.max}
              step={5}
              format={(intensity) => `${String(intensity)}%`}
              onSettle={(caretFxIntensity) => {
                update({ display: { caretFxIntensity } });
              }}
            />
          </LookRow>
        </>
      )}
      {disabled && <p className="text-xs text-fg-muted">Pick a caret shape to use an effect.</p>}
    </div>
  );
}

export function CaretSection({ value, update }: LookSectionProps) {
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
      <CaretFxPanel value={value} update={update} />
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
      <SkinPicker
        value={display.raceSkin}
        character={display.raceCharacter}
        name={name}
        avatarUrl={avatarUrl}
        onChange={(raceSkin) => {
          update({ display: { raceSkin } });
        }}
      />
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
      <LookRow
        label="Finger colours"
        hint="Colour the finger guide under the keyboard by finger. Keys keep the theme's colour."
      >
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
  contour: "Contour",
  flow: "Flow",
  constellation: "Constellation",
  mesh: "Mesh",
  blueprint: "Blueprint",
  isometric: "Isometric",
  halftone: "Halftone",
  rings: "Rings",
  grain: "Grain",
  dots: "Dots",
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
              <span className="relative isolate block h-12 w-full overflow-hidden rounded-lg bg-bg">
                <span aria-hidden="true" className="tl-backdrop" style={layer?.style}>
                  <span className="tl-pattern" data-pattern={pattern} />
                </span>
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

/**
 * The racer's colourway: earned by racing. Locked ones show what unlocks them and how far
 * along the player is; the server shows others only a colourway that's really unlocked.
 */
function SkinPicker({
  value,
  character,
  name,
  avatarUrl,
  onChange,
}: {
  value: RaceSkin;
  character: RaceCharacter;
  name: string;
  avatarUrl: string | null;
  onChange: (skin: RaceSkin) => void;
}) {
  const { isAuthenticated } = useAuth();
  const unlocks = useRaceUnlocks(isAuthenticated);
  const stats = unlocks.data ?? { races: 0, wins: 0, bestWpm: 0 };
  return (
    <div className="flex flex-col gap-2 py-3">
      <div>
        <p className="text-sm font-medium">Colourway</p>
        <p className="text-xs text-fg-muted">
          {isAuthenticated
            ? "Earned by racing. Everyone in your races sees it."
            : "Earned by racing: sign in or race as a guest to start unlocking."}
        </p>
      </div>
      <div
        role="radiogroup"
        aria-label="Racer colourway"
        className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2"
      >
        {RACE_SKINS.map((skin) => {
          const info = RACE_SKIN_INFO[skin];
          const share = Math.min(1, info.progress(stats));
          const unlocked = share >= 1;
          const selected = value === skin;
          return (
            <button
              key={skin}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={!unlocked}
              title={unlocked ? info.label : `Locked: ${info.requirement}`}
              onClick={() => {
                onChange(skin);
              }}
              className={cx(
                "relative flex flex-col items-center gap-1 rounded-xl px-1 pt-2 pb-1.5 text-[11px] transition-colors",
                selected
                  ? "bg-accent-soft ring-2 ring-accent"
                  : "ring-1 ring-border enabled:hover:bg-surface-muted",
                !unlocked && "cursor-not-allowed",
              )}
            >
              <RaceCharacterFigure
                character={character}
                skin={skin}
                name={name}
                avatarUrl={avatarUrl}
                pose="idle"
                wpm={70}
                animation="minimal"
                size={2.5}
                // Dimmed, still in its colours: you can see what you're working towards.
                className={unlocked ? "" : "opacity-50"}
              />
              <span className="flex items-center gap-1 font-medium">
                {!unlocked && <span aria-hidden="true">🔒</span>}
                {info.label}
              </span>
              {!unlocked && (
                <span className="flex w-full flex-col items-center gap-0.5 px-1 text-[10px] leading-tight text-fg-muted">
                  {info.requirement}
                  <span className="h-1 w-full overflow-hidden rounded-full bg-fg/10">
                    <span
                      className="block h-full rounded-full bg-accent"
                      style={{ width: `${String(Math.round(share * 100))}%` }}
                    />
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

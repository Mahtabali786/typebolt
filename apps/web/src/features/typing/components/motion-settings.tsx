"use client";

import {
  BACKGROUND_EFFECTS,
  CARET_MOTIONS,
  CORRECT_ANIMATIONS,
  ERROR_FEEDBACKS,
  INCORRECT_ANIMATIONS,
  MOTION_INTENSITIES,
  MOTION_LEVELS,
  MOTION_PRESET_SETTINGS,
  PROGRESS_ANIMATIONS,
  STREAK_EFFECTS,
  WORD_ANIMATIONS,
  type MotionCustomization,
  type MotionLevel,
  type TypingDisplay,
} from "@typinglab/shared";
import { gsap } from "gsap";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import { cx } from "@/lib/cx";

import { animateCorrect, animateIncorrect, animateWord, errorFeedback } from "../lib/char-motion";
import { motionPreset, useReducedMotion, type MotionPreset } from "../lib/motion";
import { caretGlides, isCustomised, presetPatch } from "../lib/motion-presets";
import { ProgressLine } from "./live-stats";
import { LookRow, type LookSectionProps } from "./look-settings";
import { layoutBox } from "./typing-surface";

/**
 * Settings → Motion: presets that set every animation at once, then an optional section to
 * change each animation on its own. Everything is stored in the player's display settings
 * (the same document as the theme, font and caret), so it syncs with their account and
 * applies at once. The previews run the same animation code as the typing test.
 */

const PRESET_INFO: Record<MotionLevel, { label: string; hint: string }> = {
  smooth: { label: "Smooth", hint: "Fluid caret and gentle fades." },
  playful: { label: "Playful", hint: "Springy caret, letters pop, mistakes bounce." },
  calm: { label: "Calm", hint: "Gentle and quiet. No bouncing." },
  energetic: { label: "Energetic", hint: "Fast, punchy, confetti streaks." },
  retro: { label: "Retro", hint: "Pixel steps, arcade glitches." },
  minimal: { label: "Minimal", hint: "Almost instant, subtle fades." },
  cyber: { label: "Cyber", hint: "Neon glitches and scan lines." },
  float: { label: "Float", hint: "Letters drift and dissolve." },
  off: { label: "Off", hint: "Nothing moves." },
};

const LABEL: Record<string, string> = {
  fade: "Fade",
  pop: "Pop",
  slide: "Slide",
  float: "Float",
  dissolve: "Dissolve",
  "scale-in": "Scale in",
  "slide-down": "Slide down",
  elastic: "Elastic pop",
  typewriter: "Typewriter reveal",
  color: "Colour change",
  shake: "Shake",
  glitch: "Glitch",
  bounce: "Bounce",
  flash: "Flash",
  none: "None",
  smooth: "Smooth",
  blink: "Blink",
  pulse: "Pulse",
  static: "Static",
  glow: "Glow",
  confetti: "Confetti",
  spring: "Spring",
  instant: "Instant",
  subtle: "Subtle",
  particles: "Particles",
  low: "Low",
  medium: "Medium",
  high: "High",
  bouncy: "Bounce",
  sprint: "Sprint",
};

/** How a typed character appears, as the appearance list names them. */
const APPEAR_LABEL: Record<string, string> = {
  fade: "Fade in",
  "scale-in": "Scale in",
  slide: "Slide up",
  "slide-down": "Slide down",
  dissolve: "Blur in",
  pop: "Pop in",
  elastic: "Elastic pop",
  typewriter: "Typewriter reveal",
  glow: "Glow reveal",
  color: "Colour change",
  float: "Float down",
};

const options = <T extends string>(values: readonly T[]) =>
  values.map((value) => ({ value, label: LABEL[value] ?? value }));

/** Race movement as offered here; Minimal (no run cycle) stays in the Race settings. */
const RACE_MOVEMENTS = ["smooth", "bouncy", "sprint", "instant"] as const;

type PreviewSettings = Pick<
  TypingDisplay,
  | "correctAnimation"
  | "incorrectAnimation"
  | "wordAnimation"
  | "caretMotion"
  | "errorFeedback"
  | "progressAnimation"
>;

/**
 * Text that types itself with a set of animations: the letters land, one mistake is made
 * and fixed (in the full preview), finished words are acknowledged, and the caret moves as
 * chosen. Runs only while `playing`; timers and tweens are cleared on unmount.
 */
function MotionPreview({
  text,
  settings,
  motion,
  playing,
  progress = false,
  className,
}: {
  text: string;
  settings: PreviewSettings;
  motion: MotionPreset | null;
  playing: boolean;
  /** Show a progress bar under the text (full preview). */
  progress?: boolean;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const caret = useRef<HTMLSpanElement>(null);
  const letters = useRef<(HTMLSpanElement | null)[]>([]);
  // The full preview makes one mistake each loop, on the 7th letter, and fixes it.
  const mistakeAt = progress ? 6 : -1;
  const step = motion?.level === "float" ? 210 : 150;
  const active = playing && motion !== null;
  const [run, setRun] = useState({ typed: 0, wrong: false });
  // At rest the text shows typed in full.
  const typed = active ? run.typed : text.length;
  const wrong = active && run.wrong;

  useEffect(() => {
    if (!active) return;
    let count = -1;
    let mistaken = false;
    const timer = setInterval(() => {
      if (count === mistakeAt && !mistaken) {
        mistaken = true;
        setRun({ typed: count, wrong: true });
        return;
      }
      count = count >= text.length + 5 ? 0 : count + 1;
      if (count === 0) mistaken = false;
      setRun({ typed: count, wrong: false });
    }, step);
    return () => {
      clearInterval(timer);
    };
  }, [active, text, mistakeAt, step]);

  // Each new letter (or the mistake) plays its animation; the caret moves to the next letter.
  const previous = useRef(typed);
  useLayoutEffect(() => {
    const root = box.current;
    const caretElement = caret.current;
    if (!root || !caretElement) return;
    const em = parseFloat(getComputedStyle(root).fontSize) || 16;
    const before = previous.current;
    previous.current = typed;
    if (motion && playing) {
      if (wrong) {
        const letter = letters.current[typed];
        if (letter) animateIncorrect(letter, settings.incorrectAnimation, motion, em);
        const word = letter?.parentElement ?? null;
        errorFeedback(settings.errorFeedback, word, root, motion);
      } else if (typed === before + 1) {
        const letter = letters.current[typed - 1];
        if (letter && letter.textContent !== " ") {
          animateCorrect(letter, settings.correctAnimation, motion, { em, effectsFade: false });
        } else if (letter) {
          // A space: the word before it is done.
          const word = letter.previousElementSibling;
          if (word instanceof HTMLElement) animateWord(word, settings.wordAnimation, motion, em);
        }
      }
    }
    // The caret sits before the next letter, or after the last one.
    const target = letters.current[Math.min(typed, text.length - 1)];
    const place = target ? layoutBox(target, root) : null;
    if (!place) return;
    const x = typed >= text.length ? place.x + place.width : place.x;
    const glide = motion && playing && caretGlides(settings.caretMotion) && typed > 0;
    if (glide) gsap.to(caretElement, { x, y: place.y, ...motion.caret, overwrite: true });
    else gsap.set(caretElement, { x, y: place.y, overwrite: true });
    caretElement.style.height = `${String(place.height)}px`;
  }, [typed, wrong, motion, playing, settings, text.length]);

  useEffect(
    () => () => {
      gsap.killTweensOf(caret.current);
    },
    [],
  );

  // Letters grouped in words (inline-block, as in the test), spaces between them.
  let index = 0;
  const parts = text.split(" ");
  const caretAnimation =
    settings.caretMotion === "pulse" && motion
      ? "tl-caret-pulse 1.6s ease-in-out infinite"
      : (settings.caretMotion === "blink" || settings.caretMotion === "smooth") && !playing
        ? "tl-caret-blink 1.1s step-end infinite"
        : undefined;
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <div ref={box} aria-hidden="true" className="relative rounded-lg font-mono whitespace-nowrap">
        {parts.map((word, wordIndex) => {
          const letterSpans = word.split("").map((char) => {
            const position = index++;
            const state =
              wrong && position === typed ? "wrong" : position < typed ? "typed" : "untyped";
            return (
              <span
                key={position}
                ref={(element) => {
                  letters.current[position] = element;
                }}
                className={cx(
                  state === "typed"
                    ? "text-fg"
                    : state === "wrong"
                      ? "text-error"
                      : "text-fg-subtle",
                )}
              >
                {char}
              </span>
            );
          });
          const space =
            wordIndex < parts.length - 1
              ? (() => {
                  const position = index++;
                  return (
                    <span
                      key={`s${String(position)}`}
                      ref={(element) => {
                        letters.current[position] = element;
                      }}
                    >
                      {" "}
                    </span>
                  );
                })()
              : null;
          return (
            <span key={wordIndex}>
              <span className="inline-block">{letterSpans}</span>
              {space}
            </span>
          );
        })}
        <span
          ref={caret}
          className="pointer-events-none absolute top-0 left-0 w-[2px] rounded-full bg-accent"
          style={caretAnimation ? { animation: caretAnimation } : undefined}
        />
      </div>
      {progress && (
        <ProgressLine
          progress={typed / text.length}
          motion={playing ? motion : null}
          animation={settings.progressAnimation}
        />
      )}
    </div>
  );
}

function PresetCard({
  level,
  selected,
  customised,
  intensity,
  still,
  onSelect,
}: {
  level: MotionLevel;
  selected: boolean;
  customised: boolean;
  intensity: TypingDisplay["motionIntensity"];
  still: boolean;
  onSelect: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const info = PRESET_INFO[level];
  const motion = level === "off" || still ? null : motionPreset(level, intensity);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      onMouseEnter={() => {
        setHovered(true);
      }}
      onMouseLeave={() => {
        setHovered(false);
      }}
      onFocus={() => {
        setHovered(true);
      }}
      onBlur={() => {
        setHovered(false);
      }}
      className={cx(
        "flex min-w-0 flex-col gap-1.5 rounded-2xl p-3 text-start transition-colors duration-200",
        selected
          ? "bg-accent-soft ring-2 ring-accent"
          : "ring-1 ring-border hover:bg-surface-muted",
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{info.label}</span>
        {selected && customised && (
          <span className="rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] text-fg-muted">
            Customised
          </span>
        )}
      </span>
      <MotionPreview
        text="type it"
        settings={MOTION_PRESET_SETTINGS[level].custom}
        motion={motion}
        playing={hovered}
        className="text-base"
      />
      <span className="text-xs leading-snug text-fg-muted">{info.hint}</span>
    </button>
  );
}

/** One customisation choice: a label and a compact segmented control. */
function Choice<K extends keyof MotionCustomization>({
  label,
  field,
  values,
  value,
  onChange,
}: {
  label: string;
  field: K;
  values: readonly MotionCustomization[K][];
  value: MotionCustomization[K];
  onChange: (field: K, value: MotionCustomization[K]) => void;
}) {
  return (
    <LookRow label={label}>
      {values.length > 5 ? (
        // Long lists read better as a menu than as a row of buttons.
        <Select
          aria-label={label}
          value={value}
          options={options(values).map((option) =>
            field === "correctAnimation"
              ? { ...option, label: APPEAR_LABEL[option.value] ?? option.label }
              : option,
          )}
          onChange={(next) => {
            onChange(field, next);
          }}
        />
      ) : (
        <SegmentedControl
          label={label}
          options={options(values)}
          value={value}
          onChange={(next) => {
            onChange(field, next);
          }}
        />
      )}
    </LookRow>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <p className="pt-3 text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
        {title}
      </p>
      <div className="divide-y divide-border">{children}</div>
    </div>
  );
}

export function MotionSection({ value, update }: LookSectionProps) {
  const { display } = value;
  const system = useReducedMotion();
  const reduced = system || display.reducedMotion;
  const [open, setOpen] = useState(false);
  const panel = useId();
  const customised = isCustomised(display);
  const motion =
    display.motion === "off" || reduced
      ? null
      : motionPreset(display.motion, display.motionIntensity);
  const set = (patch: Partial<TypingDisplay>) => {
    update({ display: patch });
  };
  const choose = <K extends keyof MotionCustomization>(field: K, next: MotionCustomization[K]) => {
    if (field === "caretMotion") {
      const caretMotion = next as TypingDisplay["caretMotion"];
      update({ display: { caretMotion }, smoothCaret: caretGlides(caretMotion) });
    } else set({ [field]: next });
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label="Motion preset"
        className="grid grid-cols-2 gap-2 sm:grid-cols-3"
      >
        {MOTION_LEVELS.map((level) => (
          <PresetCard
            key={level}
            level={level}
            selected={display.motion === level}
            customised={customised}
            intensity={display.motionIntensity}
            still={reduced}
            onSelect={() => {
              update(presetPatch(level));
            }}
          />
        ))}
      </div>
      <p className="text-xs text-fg-muted">
        Hover a preset to preview it. Choosing one also sets its typing effects (Effects) and resets
        the choices below to its own.
      </p>
      {system && (
        <p className="rounded-xl bg-surface-muted px-3 py-2 text-xs text-fg-muted">
          Your device asks for reduced motion, so animations stay off here whatever you choose.
        </p>
      )}

      <div className="divide-y divide-border">
        <LookRow
          label="Reduced motion"
          hint="Nothing moves; typing effects become soft fades. Always on when your device asks for it."
        >
          <Toggle
            label="Reduced motion"
            checked={reduced}
            disabled={system}
            onChange={(reducedMotion) => {
              set({ reducedMotion });
            }}
          />
        </LookRow>
        <LookRow
          label="Particle effects"
          hint="Particles in typing effects, confetti, race dust and the background."
        >
          <Toggle
            label="Particle effects"
            checked={display.particleEffects}
            onChange={(particleEffects) => {
              set({ particleEffects });
            }}
          />
        </LookRow>
        <LookRow label="Intensity" hint="How far letters travel, grow and shake.">
          <SegmentedControl
            label="Animation intensity"
            options={options(MOTION_INTENSITIES)}
            value={display.motionIntensity}
            onChange={(motionIntensity) => {
              set({ motionIntensity });
            }}
          />
        </LookRow>
      </div>

      <div className="rounded-2xl ring-1 ring-border">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => {
            setOpen(!open);
          }}
          className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-start hover:bg-surface-muted"
        >
          <span>
            <span className="text-sm font-medium">Customise animations</span>
            <span className="block text-xs text-fg-muted">
              {customised
                ? `Changed from ${PRESET_INFO[display.motion].label}`
                : `As in ${PRESET_INFO[display.motion].label}`}
            </span>
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className={cx(
              "size-4 shrink-0 fill-none stroke-current stroke-2 transition-transform duration-200",
              open && "rotate-180",
            )}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        {open && (
          <div id={panel} className="flex flex-col px-3 pb-3">
            <div className="rounded-xl bg-surface-muted px-4 py-3">
              <MotionPreview
                text="type with style"
                settings={display}
                motion={motion}
                playing={motion !== null}
                progress
                className="text-lg"
              />
            </div>
            <Group title="Characters">
              <Choice
                label="Correct character"
                field="correctAnimation"
                values={CORRECT_ANIMATIONS}
                value={display.correctAnimation}
                onChange={choose}
              />
              <Choice
                label="Incorrect character"
                field="incorrectAnimation"
                values={INCORRECT_ANIMATIONS}
                value={display.incorrectAnimation}
                onChange={choose}
              />
              <Choice
                label="Word completion"
                field="wordAnimation"
                values={WORD_ANIMATIONS}
                value={display.wordAnimation}
                onChange={choose}
              />
            </Group>
            <Group title="Caret">
              <Choice
                label="Caret animation"
                field="caretMotion"
                values={CARET_MOTIONS}
                value={display.caretMotion}
                onChange={choose}
              />
            </Group>
            <Group title="Feedback">
              <Choice
                label="Streak"
                field="streakEffect"
                values={STREAK_EFFECTS}
                value={display.streakEffect}
                onChange={choose}
              />
              <Choice
                label="Progress bar"
                field="progressAnimation"
                values={PROGRESS_ANIMATIONS}
                value={display.progressAnimation}
                onChange={choose}
              />
              <Choice
                label="Errors"
                field="errorFeedback"
                values={ERROR_FEEDBACKS}
                value={display.errorFeedback}
                onChange={choose}
              />
            </Group>
            <Group title="Race and background">
              <Choice
                label="Race movement"
                field="raceAnimation"
                values={RACE_MOVEMENTS}
                value={display.raceAnimation}
                onChange={choose}
              />
              <Choice
                label="Background"
                field="backgroundEffect"
                values={BACKGROUND_EFFECTS}
                value={display.backgroundEffect}
                onChange={choose}
              />
            </Group>
            {customised && (
              <div className="flex justify-end pt-3">
                <button
                  type="button"
                  onClick={() => {
                    // Back to the preset's own choices; typing effects stay as they are.
                    const { custom } = MOTION_PRESET_SETTINGS[display.motion];
                    update({ display: custom, smoothCaret: caretGlides(custom.caretMotion) });
                  }}
                  className="text-xs font-medium text-fg-muted underline-offset-4 hover:text-fg hover:underline"
                >
                  Reset to {PRESET_INFO[display.motion].label}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import {
  DEFAULT_TYPING_DISPLAY,
  KEYSTROKE_EFFECTS,
  TYPING_DISPLAY_LIMITS,
  TYPING_EFFECTS,
  type KeystrokeEffect,
  type TypingDisplay,
  type TypingEffect,
} from "@typinglab/shared";
import { gsap } from "gsap";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Toggle } from "@/components/ui/toggle";
import { cx } from "@/lib/cx";

import { MOTION_PRESETS, useReducedMotion } from "../lib/motion";
import {
  EffectsEngine,
  effectDuration,
  effectMode,
  playTypedChar,
  type EffectMode,
  type EffectSettings,
} from "../lib/typing-effects";
import { LookRow, SettledSlider, type LookSectionProps } from "./look-settings";

/**
 * Typing effects settings: the effect a correctly typed character leaves with, the motion on
 * the character itself, their speed, intensity and particles, presets, and gentle (reduced
 * motion) effects. Every preview runs the real effects engine, so it shows what typing does.
 */

export const TYPING_EFFECT_INFO: Record<TypingEffect, string> = {
  "particle-dissolve": "Particle dissolve",
  "mini-explosion": "Mini explosion",
  "smoke-fade": "Smoke fade",
  glitch: "Glitch",
  "liquid-splash": "Liquid splash",
  "shrink-fade": "Shrink & fade",
  "fold-collapse": "Fold & collapse",
  "fly-away": "Speed fly away",
  "magnetic-pull": "Magnetic pull",
  "rotation-fade": "Rotation fade",
  "vertical-drop": "Vertical drop",
};

const KEYSTROKE_LABEL: Record<KeystrokeEffect, string> = {
  pop: "Pop",
  bounce: "Key press bounce",
  wave: "Wave",
  glow: "Glow pulse",
  impact: "Impact",
  none: "None",
};

type EffectFields = Pick<
  TypingDisplay,
  | "typingEffect"
  | "typingEffectRandom"
  | "typingEffectSpeed"
  | "typingEffectIntensity"
  | "particleDensity"
  | "keystrokeEffect"
>;

const d = DEFAULT_TYPING_DISPLAY;

/** Ready-made sets of the effect settings. Balanced is the default. */
export const EFFECT_PRESETS: readonly {
  id: string;
  label: string;
  hint: string;
  fields: EffectFields;
}[] = [
  {
    id: "subtle",
    label: "Subtle",
    hint: "Quick, quiet shrink",
    fields: {
      typingEffect: "shrink-fade",
      typingEffectRandom: false,
      typingEffectSpeed: 130,
      typingEffectIntensity: 30,
      particleDensity: 15,
      keystrokeEffect: "none",
    },
  },
  {
    id: "balanced",
    label: "Balanced",
    hint: "The default",
    fields: {
      typingEffect: d.typingEffect,
      typingEffectRandom: d.typingEffectRandom,
      typingEffectSpeed: d.typingEffectSpeed,
      typingEffectIntensity: d.typingEffectIntensity,
      particleDensity: d.particleDensity,
      keystrokeEffect: d.keystrokeEffect,
    },
  },
  {
    id: "showtime",
    label: "Showtime",
    hint: "Big bursts and impacts",
    fields: {
      typingEffect: "mini-explosion",
      typingEffectRandom: false,
      typingEffectSpeed: 90,
      typingEffectIntensity: 100,
      particleDensity: 90,
      keystrokeEffect: "impact",
    },
  },
  {
    id: "chaos",
    label: "Surprise me",
    hint: "A different effect every key",
    fields: {
      typingEffect: d.typingEffect,
      typingEffectRandom: true,
      typingEffectSpeed: 110,
      typingEffectIntensity: 70,
      particleDensity: 60,
      keystrokeEffect: "wave",
    },
  },
];

const matches = (display: TypingDisplay, fields: EffectFields) =>
  (Object.keys(fields) as (keyof EffectFields)[]).every((key) => display[key] === fields[key]);

/** An engine on a canvas for as long as the component is mounted (and effects are on). */
function useEngine(on: boolean) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<EffectsEngine | null>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element || !on) return;
    const created = new EffectsEngine(element);
    engine.current = created;
    return () => {
      created.destroy();
      engine.current = null;
    };
  }, [on]);
  return { canvas, engine };
}

/** One effect, looping on a letter while selected or hovered. */
function StylePreview({
  effect,
  settings,
  mode,
  playing,
}: {
  effect: TypingEffect | "random";
  settings: EffectSettings;
  mode: EffectMode;
  playing: boolean;
}) {
  const letter = useRef<HTMLSpanElement>(null);
  const { canvas, engine } = useEngine(mode !== "off");
  useEffect(() => {
    if (!playing || mode === "off") return;
    const preview: EffectSettings = {
      ...settings,
      typingEffect: effect === "random" ? settings.typingEffect : effect,
      typingEffectRandom: effect === "random",
      keystrokeEffect: "none",
    };
    let index = 0;
    const play = () => {
      if (letter.current && engine.current) {
        playTypedChar(letter.current, {
          engine: engine.current,
          mode,
          settings: preview,
          index: index++,
        });
      }
    };
    play();
    const every =
      effectDuration(effect === "random" ? "smoke-fade" : effect, settings.typingEffectSpeed) + 350;
    const timer = setInterval(play, every);
    return () => {
      clearInterval(timer);
    };
  }, [playing, mode, effect, settings, engine]);
  return (
    <span aria-hidden="true" className="relative flex h-10 w-full items-center justify-center">
      <span ref={letter} className="font-mono text-2xl leading-none text-fg">
        {effect === "random" ? "?" : "a"}
      </span>
      <canvas
        ref={canvas}
        className="pointer-events-none absolute -inset-3 h-[calc(100%+1.5rem)] w-[calc(100%+1.5rem)]"
      />
    </span>
  );
}

/** Plain ASCII, so splitting it into characters is safe. */
const SAMPLE = "smooth typing feels great";

/** A line that types itself with the current settings: exactly what the test does. */
function LivePreview({ display, mode }: { display: TypingDisplay; mode: EffectMode }) {
  const letters = useRef<(HTMLSpanElement | null)[]>([]);
  const { canvas, engine } = useEngine(mode !== "off");
  const [typed, setTyped] = useState(0);
  const pace = display.typingEffectSpeed / 100;

  useEffect(() => {
    if (mode === "off") return;
    const timer = setInterval(() => {
      setTyped((count) => (count >= SAMPLE.length + 6 ? 0 : count + 1));
    }, 130);
    return () => {
      clearInterval(timer);
    };
  }, [mode]);

  useLayoutEffect(() => {
    const element = letters.current[typed - 1];
    const current = engine.current;
    if (!element || !current || typed > SAMPLE.length || SAMPLE[typed - 1] === " ") return;
    playTypedChar(element, {
      engine: current,
      mode,
      settings: display,
      index: typed,
      toward: letters.current[typed] ?? null,
    });
    if (mode === "full" && display.keystrokeEffect === "pop") {
      const pop = MOTION_PRESETS.playful.pop;
      if (pop) {
        gsap.fromTo(
          element,
          { display: "inline-block", y: pop.y, scale: pop.scale },
          {
            y: 0,
            scale: 1,
            duration: pop.duration / pace,
            ease: pop.ease,
            clearProps: "display,transform",
            overwrite: true,
          },
        );
      }
    }
    // Only a new letter plays; settings changes apply from the next one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);

  return (
    <div
      aria-hidden="true"
      className="relative my-3 overflow-visible rounded-xl bg-surface-muted px-4 py-3 font-mono text-xl"
    >
      {SAMPLE.split("").map((char, index) => (
        <span
          key={index}
          ref={(element) => {
            letters.current[index] = element;
          }}
          className={cx(
            index < typed ? "text-fg" : "text-fg-subtle",
            index === typed && "underline decoration-accent decoration-2 underline-offset-4",
          )}
        >
          {char}
        </span>
      ))}
      <canvas
        ref={canvas}
        className="pointer-events-none absolute -inset-6 h-[calc(100%+3rem)] w-[calc(100%+3rem)]"
      />
    </div>
  );
}

export function EffectsSection({ value, update }: LookSectionProps) {
  const { display } = value;
  const reduced = useReducedMotion();
  const mode = effectMode(display, reduced);
  const [hovered, setHovered] = useState<TypingEffect | "random" | null>(null);
  const set = (patch: Partial<TypingDisplay>) => {
    update({ display: patch });
  };
  const limits = TYPING_DISPLAY_LIMITS;
  const selected: TypingEffect | "random" = display.typingEffectRandom
    ? "random"
    : display.typingEffect;

  return (
    <div className="divide-y divide-border">
      <LookRow
        label="Typing effects"
        hint="Correct characters leave with an effect. Never changes your speed, accuracy or caret."
      >
        <Toggle
          label="Typing effects"
          checked={display.typingEffects}
          onChange={(typingEffects) => {
            set({ typingEffects });
          }}
        />
      </LookRow>

      {display.typingEffects && (
        <>
          {mode === "off" ? (
            <p className="py-3 text-xs text-fg-muted">
              Motion is off (Motion settings), so effects don&apos;t play. Turn motion on to see
              them.
            </p>
          ) : (
            <div className="py-2">
              <LivePreview display={display} mode={mode} />
              {mode === "gentle" && (
                <p className="text-xs text-fg-muted">
                  {display.gentleEffects
                    ? "Gentle effects are on"
                    : "Your system asks for reduced motion"}
                  : characters fade where they are, without movement or particles.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2 py-3">
            <p className="text-sm font-medium">Presets</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {EFFECT_PRESETS.map((preset) => {
                const active = matches(display, preset.fields);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      set(preset.fields);
                    }}
                    className={cx(
                      "flex flex-col items-start rounded-xl px-3 py-2 text-start transition-colors",
                      active
                        ? "bg-accent-soft ring-2 ring-accent"
                        : "ring-1 ring-border hover:bg-surface-muted",
                    )}
                  >
                    <span className="text-sm font-medium">{preset.label}</span>
                    <span className="text-[11px] text-fg-muted">{preset.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2 py-3">
            <div>
              <p className="text-sm font-medium">Effect</p>
              <p className="text-xs text-fg-muted">
                Hover to preview. Random plays a different one on every character.
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label="Typing effect"
              className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2"
              onMouseLeave={() => {
                setHovered(null);
              }}
            >
              {[...TYPING_EFFECTS, "random" as const].map((effect) => {
                const isSelected = selected === effect;
                return (
                  <button
                    key={effect}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onMouseEnter={() => {
                      setHovered(effect);
                    }}
                    onFocus={() => {
                      setHovered(effect);
                    }}
                    onClick={() => {
                      set(
                        effect === "random"
                          ? { typingEffectRandom: true }
                          : { typingEffect: effect, typingEffectRandom: false },
                      );
                    }}
                    className={cx(
                      "flex flex-col items-center gap-1 rounded-xl px-1 pt-2 pb-1.5 text-[11px] transition-colors",
                      isSelected
                        ? "bg-accent-soft ring-2 ring-accent"
                        : "ring-1 ring-border hover:bg-surface-muted",
                    )}
                  >
                    <StylePreview
                      effect={effect}
                      settings={display}
                      mode={mode}
                      playing={hovered === effect || (hovered === null && isSelected)}
                    />
                    {effect === "random" ? "Random" : TYPING_EFFECT_INFO[effect]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2 py-3">
            <div>
              <p className="text-sm font-medium">Keystroke motion</p>
              <p className="text-xs text-fg-muted">How the character you type moves as it lands.</p>
            </div>
            <div role="radiogroup" aria-label="Keystroke motion" className="flex flex-wrap gap-1.5">
              {KEYSTROKE_EFFECTS.map((effect) => (
                <button
                  key={effect}
                  type="button"
                  role="radio"
                  aria-checked={display.keystrokeEffect === effect}
                  onClick={() => {
                    set({ keystrokeEffect: effect });
                  }}
                  className={cx(
                    "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    display.keystrokeEffect === effect
                      ? "bg-accent text-accent-fg"
                      : "bg-surface-muted text-fg-muted hover:text-fg",
                  )}
                >
                  {KEYSTROKE_LABEL[effect]}
                </button>
              ))}
            </div>
          </div>

          <LookRow label="Speed" hint="How quickly effects play.">
            <SettledSlider
              label="Effect speed"
              value={display.typingEffectSpeed}
              min={limits.typingEffectSpeed.min}
              max={limits.typingEffectSpeed.max}
              step={10}
              format={(speed) => `${String(speed)}%`}
              onSettle={(typingEffectSpeed) => {
                set({ typingEffectSpeed });
              }}
            />
          </LookRow>
          <LookRow label="Intensity" hint="How far characters travel, turn and grow.">
            <SettledSlider
              label="Effect intensity"
              value={display.typingEffectIntensity}
              min={limits.typingEffectIntensity.min}
              max={limits.typingEffectIntensity.max}
              step={5}
              format={(intensity) => `${String(intensity)}%`}
              onSettle={(typingEffectIntensity) => {
                set({ typingEffectIntensity });
              }}
            />
          </LookRow>
          <LookRow label="Particles" hint="How many particles effects release. 0% for none.">
            <SettledSlider
              label="Particle density"
              value={display.particleDensity}
              min={limits.particleDensity.min}
              max={limits.particleDensity.max}
              step={5}
              format={(density) => `${String(density)}%`}
              onSettle={(particleDensity) => {
                set({ particleDensity });
              }}
            />
          </LookRow>
          <LookRow
            label="Gentle effects (reduced motion)"
            hint="Characters fade softly in place: no movement, particles or keystroke motion. Always on when your system asks for reduced motion."
          >
            <Toggle
              label="Gentle effects"
              checked={display.gentleEffects || reduced}
              disabled={reduced}
              onChange={(gentleEffects) => {
                set({ gentleEffects });
              }}
            />
          </LookRow>
          <LookRow
            label="Rivals' effects"
            hint="In races, show each racer's own effect where their caret passes."
          >
            <Toggle
              label="Rivals' effects"
              checked={display.rivalEffects}
              onChange={(rivalEffects) => {
                set({ rivalEffects });
              }}
            />
          </LookRow>
          <div className="flex justify-end py-3">
            <button
              type="button"
              onClick={() => {
                set({
                  ...EFFECT_PRESETS[1]?.fields,
                  gentleEffects: d.gentleEffects,
                  rivalEffects: d.rivalEffects,
                });
              }}
              className="text-xs font-medium text-fg-muted underline-offset-4 hover:text-fg hover:underline"
            >
              Reset effects to default
            </button>
          </div>
        </>
      )}
    </div>
  );
}

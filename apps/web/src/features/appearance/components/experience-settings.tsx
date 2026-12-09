"use client";

import {
  APP_THEMES,
  APP_THEME_SCHEME,
  APPEARANCE_LIMITS,
  applyExperienceMode,
  BACKGROUND_SCENES,
  DEFAULT_APPEARANCE,
  RACE_EFFECTS,
  TYPING_AMBIENCE,
  VISUAL_EFFECTS,
  type AppTheme,
  type Appearance,
  type BackgroundScene,
  type CaretFx,
  type ExperienceMode,
  type TypingDisplay,
} from "@typinglab/shared";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import { SettingRow, SettingsSection } from "@/features/profile/components/settings-ui";

import { LightModeControl, useLightModeHint } from "./light-mode-setting";
import { CARET_FX_OPTIONS, SettledSlider } from "@/features/typing/components/look-settings";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { useReducedMotion } from "@/features/typing/lib/motion";
import { cx } from "@/lib/cx";
import { useAppearanceStore } from "@/stores/appearance-store";

import { EFFECT_INFO, SCENE_INFO } from "../lib/scenes";
import { SceneView } from "./scene-view";

/**
 * Settings → Appearance → Experience: the site theme, background scene, visual effects,
 * typing ambience and race effects, with the experience modes as starting points. Saved with
 * the player's display settings (their account, or this browser), applied at once
 * everywhere by the appearance layer.
 */

const THEME_INFO: Record<AppTheme, { label: string; hint: string }> = {
  default: { label: "TypingLab", hint: "Follows Light, Dark or System" },
  "midnight-pro": { label: "Midnight Pro", hint: "Deep navy, cool blue" },
  "deep-ocean": { label: "Deep Ocean", hint: "Teal depths" },
  obsidian: { label: "Obsidian", hint: "Pure monochrome" },
  forest: { label: "Forest", hint: "Pine and moss" },
  "warm-espresso": { label: "Warm Espresso", hint: "Roasted browns" },
  "paper-white": { label: "Paper White", hint: "Clean, warm paper" },
  "soft-sage": { label: "Soft Sage", hint: "Muted greens" },
  "cyber-arena": { label: "Cyber Arena", hint: "Violet and cyan" },
};

const MODE_INFO: Record<Exclude<ExperienceMode, "custom">, { label: string; hint: string }> = {
  performance: { label: "Performance", hint: "No background motion. Lightest on any device." },
  balanced: { label: "Balanced", hint: "The site as it is, with quiet race touches." },
  immersive: { label: "Immersive", hint: "A living background and interactive light." },
  focus: { label: "Focus", hint: "Nothing but the text and a lit line." },
};

const ACCENTS = [
  "#3040f4",
  "#6c8cff",
  "#2bb6d6",
  "#5cc48a",
  "#e3aa14",
  "#d9541e",
  "#e5484d",
  "#a855f7",
];

const AMBIENCE_INFO: Record<(typeof TYPING_AMBIENCE)[number], { label: string; hint: string }> = {
  "active-line": { label: "Active line", hint: "The line you're typing is softly lit." },
  "progress-trail": {
    label: "Progress trail",
    hint: "A fine trail under what you've typed on the line.",
  },
  "speed-lighting": {
    label: "Speed-reactive light",
    hint: "Light at the bottom of the page grows with your speed.",
  },
};

const RACE_INFO: Record<(typeof RACE_EFFECTS)[number], { label: string; hint: string }> = {
  "racing-grid": { label: "Racing grid", hint: "Lane markings rush past while racing." },
  "avatar-glow": { label: "Avatar glow", hint: "Each racer glows softly in their colour." },
  "start-cinematic": {
    label: "Cinematic start",
    hint: "Letterbox bars close in for the countdown.",
  },
  "finish-illumination": {
    label: "Finish lights",
    hint: "A finished lane lights in its medal colour.",
  },
  "victory-confetti": {
    label: "Victory celebration",
    hint: "Confetti and sparkles for your place.",
  },
  "completion-transition": {
    label: "Results transition",
    hint: "Results ease in when the race ends.",
  },
};

function Cards({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-2 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {children}
    </div>
  );
}

function Option({
  selected,
  onSelect,
  children,
  className,
  onHover,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
  className?: string;
  onHover?: (hovered: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      onFocus={() => onHover?.(true)}
      onBlur={() => onHover?.(false)}
      className={cx(
        "flex min-w-0 flex-col gap-1.5 rounded-xl p-2.5 text-start transition-colors duration-200",
        selected
          ? "bg-accent-soft ring-2 ring-accent"
          : "ring-1 ring-border hover:bg-surface-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** A miniature page in a theme: its own tokens, scoped by `data-app-theme`. */
function ThemePreview({ theme }: { theme: AppTheme }) {
  return (
    <span
      aria-hidden="true"
      data-app-theme={theme === "default" ? undefined : theme}
      className={cx(
        "flex h-20 flex-col gap-1.5 overflow-hidden rounded-lg bg-bg p-2 ring-1 ring-border",
        theme !== "default" && APP_THEME_SCHEME[theme] === "dark" && "dark",
      )}
    >
      <span className="flex items-center gap-1">
        <span className="size-2 rounded-full bg-accent" />
        <span className="h-1.5 w-10 rounded-full bg-fg-subtle/60" />
      </span>
      <span className="flex flex-1 flex-col justify-center gap-1 rounded-md bg-surface px-2 ring-1 ring-border">
        <span className="font-mono text-[10px] leading-none text-fg">
          type <span className="text-fg-subtle">faster</span>
          <span className="ms-px inline-block h-2.5 w-px translate-y-0.5 bg-accent" />
        </span>
        <span className="h-1 w-3/4 rounded-full bg-fg-muted/40" />
      </span>
    </span>
  );
}

export function ExperienceSettings() {
  const { preferences, update } = useTypingPreferences();
  const { display } = preferences;
  const appearance = display.appearance;
  const lowPower = useAppearanceStore((state) => state.lowPower);
  const lightHint = useLightModeHint();
  const systemReduced = useReducedMotion();
  const [hoveredScene, setHoveredScene] = useState<BackgroundScene | null>(null);

  const saveDisplay = (patch: Partial<TypingDisplay>) => {
    update({ display: patch });
  };
  /** A change by hand makes the mode custom; theme and accent are apart from the modes. */
  const save = (patch: Partial<Appearance>, keepMode = false) => {
    saveDisplay({
      appearance: { ...appearance, ...patch, mode: keepMode ? appearance.mode : "custom" },
    });
  };
  const toggle = <T extends string>(list: readonly T[], item: T, on: boolean): T[] =>
    on ? [...new Set([...list, item])] : list.filter((value) => value !== item);
  const still = systemReduced || display.reducedMotion;

  return (
    <div className="flex flex-col gap-6">
      <SettingsSection title="Experience">
        <Cards label="Experience mode">
          {(Object.keys(MODE_INFO) as Exclude<ExperienceMode, "custom">[]).map((mode) => (
            <Option
              key={mode}
              selected={appearance.mode === mode}
              onSelect={() => {
                saveDisplay({ appearance: applyExperienceMode(appearance, mode) });
              }}
            >
              <span className="text-sm font-medium">{MODE_INFO[mode].label}</span>
              <span className="text-xs text-fg-muted">{MODE_INFO[mode].hint}</span>
            </Option>
          ))}
        </Cards>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <p className="text-xs text-fg-muted">
            {appearance.mode === "custom"
              ? "Custom: your own combination."
              : "Change anything below to make it your own."}
            {lowPower && " Light mode is on: every effect runs in its light version."}
          </p>
          <button
            type="button"
            onClick={() => {
              saveDisplay({ appearance: DEFAULT_APPEARANCE });
            }}
            className="text-xs font-medium text-fg-muted underline-offset-4 hover:text-fg hover:underline"
          >
            Reset to defaults
          </button>
        </div>
        <SettingRow label="Light mode" description={lightHint}>
          <LightModeControl />
        </SettingRow>
      </SettingsSection>

      <SettingsSection title="Theme">
        <div
          role="radiogroup"
          aria-label="Theme"
          className="grid grid-cols-2 gap-2 px-5 py-4 sm:grid-cols-3 lg:grid-cols-5"
        >
          {APP_THEMES.map((theme) => (
            <Option
              key={theme}
              selected={appearance.theme === theme}
              onSelect={() => {
                save({ theme }, true);
              }}
            >
              <ThemePreview theme={theme} />
              <span className="text-sm font-medium">{THEME_INFO[theme].label}</span>
              <span className="-mt-1 text-[11px] text-fg-muted">{THEME_INFO[theme].hint}</span>
            </Option>
          ))}
        </div>
        <SettingRow
          label="Accent colour"
          description="Over any theme; the text on it stays readable."
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={appearance.accent === null}
              onClick={() => {
                save({ accent: null }, true);
              }}
              className={cx(
                "rounded-full px-2.5 py-1 text-xs",
                appearance.accent === null
                  ? "bg-accent text-accent-fg"
                  : "bg-surface-muted text-fg-muted",
              )}
            >
              Theme&apos;s
            </button>
            {ACCENTS.map((colour) => (
              <button
                key={colour}
                type="button"
                aria-label={`Accent ${colour}`}
                aria-pressed={appearance.accent === colour}
                onClick={() => {
                  save({ accent: colour }, true);
                }}
                className={cx(
                  "size-6 rounded-full ring-offset-2 ring-offset-surface",
                  appearance.accent === colour ? "ring-2 ring-fg" : "ring-1 ring-border",
                )}
                style={{ background: colour }}
              />
            ))}
            <label className="relative size-6 cursor-pointer overflow-hidden rounded-full ring-1 ring-border">
              <span className="sr-only">Custom accent colour</span>
              <input
                type="color"
                value={appearance.accent ?? "#3040f4"}
                onChange={(event) => {
                  save({ accent: event.target.value.toLowerCase() }, true);
                }}
                className="absolute -inset-2 size-10 cursor-pointer"
              />
            </label>
          </div>
        </SettingRow>
      </SettingsSection>

      <SettingsSection title="Background">
        <div
          role="radiogroup"
          aria-label="Background effect"
          className="grid grid-cols-2 gap-2 px-5 py-4 sm:grid-cols-3 lg:grid-cols-5"
        >
          {BACKGROUND_SCENES.map((scene) => {
            const selected = appearance.background === scene;
            // Previews move only when chosen or hovered, so thirty tiles stay light.
            const moving =
              !still && (hoveredScene === scene || (hoveredScene === null && selected));
            return (
              <Option
                key={scene}
                selected={selected}
                onSelect={() => {
                  save({ background: scene });
                }}
                onHover={(hovered) => {
                  setHoveredScene(hovered ? scene : null);
                }}
              >
                <span
                  aria-hidden="true"
                  data-fx-still={moving ? undefined : ""}
                  className="relative isolate block h-16 overflow-hidden rounded-lg bg-bg ring-1 ring-border"
                >
                  <SceneView
                    scene={scene}
                    density={Math.min(50, appearance.density || 30)}
                    intensity={Math.max(50, appearance.intensity)}
                    still={!moving}
                    lowPower={lowPower}
                  />
                </span>
                <span className="truncate text-xs font-medium">{SCENE_INFO[scene].label}</span>
              </Option>
            );
          })}
        </div>
        <SettingRow
          label="Background opacity"
          description="How strongly the scene shows behind the page."
        >
          <SettledSlider
            label="Background opacity"
            value={appearance.backgroundOpacity}
            min={APPEARANCE_LIMITS.backgroundOpacity.min}
            max={APPEARANCE_LIMITS.backgroundOpacity.max}
            step={5}
            format={(value) => `${String(value)}%`}
            onSettle={(backgroundOpacity) => {
              save({ backgroundOpacity });
            }}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection title="Visual effects">
        <div className="grid sm:grid-cols-2">
          {VISUAL_EFFECTS.map((effect) => (
            <SettingRow
              key={effect}
              label={EFFECT_INFO[effect].label}
              description={EFFECT_INFO[effect].hint}
            >
              <Toggle
                label={EFFECT_INFO[effect].label}
                checked={appearance.effects.includes(effect)}
                onChange={(on) => {
                  save({ effects: toggle(appearance.effects, effect, on) });
                }}
              />
            </SettingRow>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection title="Motion and performance">
        <SettingRow label="Animation intensity" description="How strong glows and movement are.">
          <SettledSlider
            label="Animation intensity"
            value={appearance.intensity}
            min={APPEARANCE_LIMITS.intensity.min}
            max={APPEARANCE_LIMITS.intensity.max}
            step={5}
            format={(value) => `${String(value)}%`}
            onSettle={(intensity) => {
              save({ intensity });
            }}
          />
        </SettingRow>
        <SettingRow label="Animation speed" description="How fast background and effects move.">
          <SettledSlider
            label="Animation speed"
            value={appearance.speed}
            min={APPEARANCE_LIMITS.speed.min}
            max={APPEARANCE_LIMITS.speed.max}
            step={5}
            format={(value) => `${String(value)}%`}
            onSettle={(speed) => {
              save({ speed });
            }}
          />
        </SettingRow>
        <SettingRow
          label="Particle density"
          description="How many snowflakes, stars, lights and points."
        >
          <SettledSlider
            label="Particle density"
            value={appearance.density}
            min={APPEARANCE_LIMITS.density.min}
            max={APPEARANCE_LIMITS.density.max}
            step={5}
            format={(value) => `${String(value)}%`}
            onSettle={(density) => {
              save({ density });
            }}
          />
        </SettingRow>
        <SettingRow
          label="Reduced motion"
          description="Everything holds still. Always on when your device asks for it."
        >
          <Toggle
            label="Reduced motion"
            checked={still}
            disabled={systemReduced}
            onChange={(reducedMotion) => {
              saveDisplay({ reducedMotion });
            }}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection title="Typing">
        {TYPING_AMBIENCE.map((item) => (
          <SettingRow
            key={item}
            label={AMBIENCE_INFO[item].label}
            description={AMBIENCE_INFO[item].hint}
          >
            <Toggle
              label={AMBIENCE_INFO[item].label}
              checked={appearance.typingAmbience.includes(item)}
              onChange={(on) => {
                save({ typingAmbience: toggle(appearance.typingAmbience, item, on) });
              }}
            />
          </SettingRow>
        ))}
        <SettingRow label="Character exit" description="How a correctly typed character leaves.">
          <SegmentedControl
            label="Character exit"
            options={[
              { value: "dissolve", label: "Particles" },
              { value: "fade", label: "Fade out" },
              { value: "off", label: "Off" },
            ]}
            value={
              !display.typingEffects
                ? "off"
                : display.typingEffect === "particle-dissolve"
                  ? "dissolve"
                  : display.typingEffect === "shrink-fade"
                    ? "fade"
                    : "off"
            }
            onChange={(exit) => {
              saveDisplay(
                exit === "off"
                  ? { typingEffects: false }
                  : {
                      typingEffects: true,
                      typingEffectRandom: false,
                      typingEffect: exit === "dissolve" ? "particle-dissolve" : "shrink-fade",
                    },
              );
            }}
          />
        </SettingRow>
        <SettingRow
          label="Keystroke feedback"
          description="A small bounce on each typed character."
        >
          <Toggle
            label="Keystroke feedback"
            checked={display.keystrokeEffect !== "none"}
            onChange={(on) => {
              saveDisplay({ keystrokeEffect: on ? "bounce" : "none" });
            }}
          />
        </SettingRow>
        <SettingRow
          label="Caret effect"
          description="Flames, energy or special effects that grow with your speed. Levels and previews are in Typing settings."
        >
          <Select
            aria-label="Caret effect"
            value={display.caretFx}
            options={CARET_FX_OPTIONS}
            onChange={(caretFx: CaretFx) => {
              saveDisplay({ caretFx });
            }}
          />
        </SettingRow>
        <p className="px-5 py-3 text-xs text-fg-muted">
          Every typing animation, preset and effect is in{" "}
          <Link href="/settings/typing" className="text-accent underline-offset-4 hover:underline">
            Typing settings
          </Link>
          .
        </p>
      </SettingsSection>

      <SettingsSection title="Racing">
        <SettingRow
          label="Progress trails"
          description="A trail over the distance each racer has covered."
        >
          <Toggle
            label="Progress trails"
            checked={display.raceTrail}
            onChange={(raceTrail) => {
              saveDisplay({ raceTrail });
            }}
          />
        </SettingRow>
        <SettingRow
          label="Speed lines"
          description="Streaks behind racers going faster than 45 wpm."
        >
          <Toggle
            label="Speed lines"
            checked={display.raceSpeedLines}
            onChange={(raceSpeedLines) => {
              saveDisplay({ raceSpeedLines });
            }}
          />
        </SettingRow>
        {RACE_EFFECTS.map((effect) => (
          <SettingRow
            key={effect}
            label={RACE_INFO[effect].label}
            description={RACE_INFO[effect].hint}
          >
            <Toggle
              label={RACE_INFO[effect].label}
              checked={appearance.raceEffects.includes(effect)}
              onChange={(on) => {
                save({ raceEffects: toggle(appearance.raceEffects, effect, on) });
              }}
            />
          </SettingRow>
        ))}
      </SettingsSection>
    </div>
  );
}

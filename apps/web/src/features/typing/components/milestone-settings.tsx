"use client";

import {
  CELEBRATIONS,
  TYPING_DISPLAY_LIMITS,
  type Celebration,
  type CelebrationChoice,
  type CelebrationIntensity,
} from "@typinglab/shared";
import { useRef } from "react";

import { Select } from "@/components/ui/select";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Toggle } from "@/components/ui/toggle";
import { cx } from "@/lib/cx";

import type { CelebrationKind } from "../lib/celebrations";
import { useMotion } from "../lib/motion";
import { CelebrationCanvas, type CelebrationHandle } from "./celebration-canvas";
import { LookRow, SettledSlider, ThresholdInputs, type LookSectionProps } from "./look-settings";

export const CELEBRATION_LABEL: Record<Celebration, string> = {
  "electric-spark": "Electric spark",
  "star-pop": "Star pop",
  "golden-explosion": "Golden explosion",
  "cosmic-blast": "Cosmic blast",
  "lightning-strike": "Lightning strike",
  "confetti-shower": "Confetti shower",
  "fire-burst": "Fire burst",
  shockwave: "Shockwave",
  fireworks: "Fireworks",
  "pixel-explosion": "Pixel explosion",
  "meteor-shower": "Meteor shower",
  "water-splash": "Water splash",
};
const CELEBRATION_OPTIONS: readonly { value: CelebrationChoice; label: string }[] = [
  { value: "off", label: "Off" },
  ...CELEBRATIONS.map((value) => ({ value, label: CELEBRATION_LABEL[value] })),
];
const INTENSITIES: readonly { value: CelebrationIntensity; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

/** A play button for a celebration preview. */
function PlayButton({
  label,
  disabled,
  onPlay,
}: {
  label: string;
  disabled: boolean;
  onPlay: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onPlay}
      className="grid size-8 shrink-0 place-items-center rounded-lg text-fg-muted ring-1 ring-border hover:text-fg hover:ring-fg-subtle disabled:opacity-50"
    >
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
        <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
      </svg>
    </button>
  );
}

/**
 * Settings → Milestones: what plays around the caret when the test's speed first reaches each
 * milestone (the caret effect's speeds), and for new personal records on the result.
 */
export function MilestonesSection({ value, update }: LookSectionProps) {
  const { display } = value;
  const still = useMotion(display) === null;
  const stage = useRef<CelebrationHandle>(null);
  const caret = useRef<HTMLSpanElement>(null);
  const thresholds = display.caretFxThresholds;
  const options = { intensity: display.celebrateIntensity, durationMs: display.celebrateDuration };

  const preview = (kind: CelebrationKind) => {
    const mark = caret.current;
    if (!mark) return;
    const box = mark.getBoundingClientRect();
    stage.current?.play(
      kind,
      { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 },
      options,
    );
  };

  return (
    <div className="flex flex-col divide-y divide-border">
      <LookRow
        label="Milestone celebrations"
        hint="The first time your speed reaches a milestone in a test, a celebration bursts around the caret. Set a milestone to Off to skip it."
      >
        <Toggle
          label="Milestone celebrations"
          checked={display.celebrate}
          onChange={(celebrate) => {
            update({ display: { celebrate } });
          }}
        />
      </LookRow>

      {/* A line of sample text with a caret: previews play around it, as in the test. */}
      <div className="py-3">
        <div className="relative grid h-44 place-items-center overflow-visible rounded-xl bg-bg px-5 ring-1 ring-border/60">
          <CelebrationCanvas
            ref={stage}
            style={{ left: 0, top: 0, width: "100%", height: "100%" }}
          />
          <p className="text-center font-mono text-xl leading-none text-fg-subtle">
            <span className="text-fg">faster than </span>
            <span
              ref={caret}
              aria-hidden="true"
              className="mx-px inline-block h-[1.1em] w-[2px] translate-y-[0.15em] rounded-full bg-accent"
            />
            <span>ever before</span>
          </p>
        </div>
        {still && (
          <p className="mt-2 text-xs text-fg-muted">
            Motion is off, so celebrations don&apos;t play (Settings → Motion).
          </p>
        )}
      </div>

      <div className={cx("flex flex-col gap-3 py-3", !display.celebrate && "opacity-60")}>
        <div>
          <p className="text-sm font-medium">Milestones</p>
          <p className="text-xs text-fg-muted">
            The speeds are shared with the caret effect&apos;s levels.
          </p>
        </div>
        <ThresholdInputs
          value={thresholds}
          onChange={(caretFxThresholds) => {
            update({ display: { caretFxThresholds } });
          }}
        />
        <div className="flex flex-col gap-2">
          {thresholds.map((speed, index) => {
            const effect = display.celebrateEffects[index] ?? "off";
            const top = index === thresholds.length - 1;
            return (
              <div key={index} className="flex items-center gap-3">
                <span className="w-28 shrink-0 text-sm tabular-nums">
                  {speed} wpm
                  {top && <span className="block text-[11px] text-fg-subtle">top milestone</span>}
                </span>
                <Select
                  aria-label={`Celebration at ${String(speed)} wpm`}
                  value={effect}
                  options={CELEBRATION_OPTIONS}
                  className="min-w-0 flex-1"
                  onChange={(next: CelebrationChoice) => {
                    const celebrateEffects = [...display.celebrateEffects] as [
                      CelebrationChoice,
                      CelebrationChoice,
                      CelebrationChoice,
                    ];
                    celebrateEffects[index] = next;
                    update({ display: { celebrateEffects } });
                    if (!still && next !== "off") preview(next);
                  }}
                />
                <PlayButton
                  label={
                    effect === "off" ? "No celebration" : `Preview ${CELEBRATION_LABEL[effect]}`
                  }
                  disabled={still || effect === "off"}
                  onPlay={() => {
                    if (effect === "off") return;
                    preview(effect);
                    if (top) {
                      window.setTimeout(() => {
                        preview("summit");
                      }, 380);
                    }
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      <LookRow label="Intensity" hint="How many particles, and how far they reach.">
        <SegmentedControl
          label="Celebration intensity"
          options={INTENSITIES}
          value={display.celebrateIntensity}
          onChange={(celebrateIntensity) => {
            update({ display: { celebrateIntensity } });
          }}
        />
      </LookRow>
      <LookRow label="Duration" hint="How long each celebration lasts.">
        <SettledSlider
          label="Celebration duration"
          value={display.celebrateDuration}
          min={TYPING_DISPLAY_LIMITS.celebrateDuration.min}
          max={TYPING_DISPLAY_LIMITS.celebrateDuration.max}
          step={100}
          format={(ms) => `${(ms / 1000).toFixed(1)} s`}
          onSettle={(celebrateDuration) => {
            update({ display: { celebrateDuration } });
          }}
        />
      </LookRow>
      <LookRow
        label="Personal-record celebrations"
        hint="A new best speed or accuracy for the same test celebrates on the result."
      >
        <div className="flex items-center gap-2">
          <PlayButton
            label="Preview a new speed record"
            disabled={still}
            onPlay={() => {
              preview("record-wpm");
            }}
          />
          <PlayButton
            label="Preview a new accuracy record"
            disabled={still}
            onPlay={() => {
              preview("record-accuracy");
            }}
          />
          <Toggle
            label="Personal-record celebrations"
            checked={display.celebrateRecords}
            onChange={(celebrateRecords) => {
              update({ display: { celebrateRecords } });
            }}
          />
        </div>
      </LookRow>
    </div>
  );
}

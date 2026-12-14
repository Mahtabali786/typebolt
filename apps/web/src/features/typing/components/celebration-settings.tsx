"use client";

import { TYPING_DISPLAY_LIMITS, type CelebrationIntensity } from "@typinglab/shared";
import { useRef } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Toggle } from "@/components/ui/toggle";

import type { CelebrationKind } from "../lib/celebrations";
import { useMotion } from "../lib/motion";
import { CelebrationCanvas, type CelebrationHandle } from "./celebration-canvas";
import { LookRow, SettledSlider, type LookSectionProps } from "./look-settings";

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

/** Settings → Celebrations: what plays on the result for a new personal record. */
export function CelebrationsSection({ value, update }: LookSectionProps) {
  const { display } = value;
  const still = useMotion(display) === null;
  const stage = useRef<CelebrationHandle>(null);
  const caret = useRef<HTMLSpanElement>(null);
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
      {/* A line of sample text with a caret: previews play around it. */}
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

"use client";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { useAppearanceStore, type LightMode } from "@/stores/appearance-store";

const OPTIONS: readonly { value: LightMode; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
];

/** The light mode choice for this device (saved in this browser, not the account). */
export function LightModeControl() {
  const mode = useAppearanceStore((state) => state.lightMode);
  const setMode = useAppearanceStore((state) => state.setLightMode);
  return (
    <SegmentedControl
      label="Light mode"
      options={OPTIONS}
      value={mode}
      onChange={(value) => {
        setMode(value);
      }}
    />
  );
}

/** What light mode does, and whether (and why) it's on right now. */
export function useLightModeHint(): string {
  const mode = useAppearanceStore((state) => state.lightMode);
  const on = useAppearanceStore((state) => state.lowPower);
  const signals = useAppearanceStore((state) => state.lightSignals);
  const what =
    "No typing particles or drawn hands, and backgrounds hold still, so typing stays smooth.";
  if (mode === "on") return `${what} On for this device.`;
  if (mode === "off") return `${what} Off: every effect runs in full, even on battery.`;
  if (!on) return `${what} Auto turns it on on battery, or if typing drops frames. Off now.`;
  const why = signals.onBattery
    ? "this device is on battery"
    : signals.slowFrames
      ? "typing dropped frames on this device"
      : "this device is low-powered";
  return `${what} On now: ${why}.`;
}

import {
  MOTION_CUSTOM_FIELDS,
  MOTION_PRESET_SETTINGS,
  type MotionLevel,
  type TypingDisplay,
} from "@typinglab/shared";

import type { LookPatch } from "../components/look-settings";

/** Applying motion presets and telling whether the player changed a preset's choices. */

/** Smooth and pulse carets glide; blink and static jump. */
export const caretGlides = (caret: TypingDisplay["caretMotion"]) =>
  caret === "smooth" || caret === "pulse";

/** Everything a preset sets, as one change (the caret's glide included). */
export function presetPatch(level: MotionLevel): LookPatch {
  const { custom, effects } = MOTION_PRESET_SETTINGS[level];
  return {
    display: { motion: level, ...custom, ...effects },
    smoothCaret: caretGlides(custom.caretMotion),
  };
}

export const isCustomised = (display: TypingDisplay): boolean => {
  const preset = MOTION_PRESET_SETTINGS[display.motion].custom;
  return MOTION_CUSTOM_FIELDS.some((field) => display[field] !== preset[field]);
};

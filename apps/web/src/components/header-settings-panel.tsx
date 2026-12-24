"use client";

import {
  QuickSettings,
  type QuickSettingsProps,
} from "@/features/typing/components/quick-settings";
import { TYPING_FONT_VARIABLES } from "@/features/typing/lib/fonts";

/**
 * The settings panel with the font variables, so font choices preview live in it. Loaded with
 * the panel: the stylesheet that declares every font is not needed to read a page.
 */
export function HeaderSettingsPanel(props: QuickSettingsProps) {
  return (
    <div className={TYPING_FONT_VARIABLES}>
      <QuickSettings {...props} />
    </div>
  );
}

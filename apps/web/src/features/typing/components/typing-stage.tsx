"use client";

import type { TypingDisplay } from "@typinglab/shared";
import { gsap } from "gsap";
import { useLayoutEffect, useRef, type ReactNode } from "react";

import { cx } from "@/lib/cx";

import { TYPING_FONT_VARIABLES } from "../lib/fonts";
import type { MotionPreset } from "../lib/motion";
import { stageTheme } from "../lib/themes";

/**
 * The themed area around a test and its result: applies the chosen theme (scoped token
 * overrides), custom accent, background pattern and font variables. A theme change fades
 * in rather than snapping.
 */
export function TypingStage({
  display,
  motion,
  className,
  children,
}: {
  display: Pick<TypingDisplay, "theme" | "accent" | "backgroundPattern">;
  motion: MotionPreset | null;
  className?: string;
  children: ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const shown = useRef(display.theme);
  const theme = stageTheme(display);

  useLayoutEffect(() => {
    if (shown.current === display.theme) return;
    shown.current = display.theme;
    if (motion && stage.current) {
      gsap.fromTo(
        stage.current,
        { opacity: 0.55 },
        { opacity: 1, duration: 0.5, ease: "power2.out" },
      );
    }
  }, [display.theme, motion]);

  return (
    <div
      ref={stage}
      data-typing-theme={theme["data-typing-theme"]}
      data-typing-pattern={theme["data-typing-pattern"]}
      style={theme.style}
      className={cx(
        TYPING_FONT_VARIABLES,
        "rounded-[1.75rem] p-3 text-fg transition-colors duration-500 sm:p-6",
        // The site theme gets a faint tint so the stage still reads as one area.
        display.theme === "app" ? "bg-surface-muted/50" : "bg-bg",
        className,
      )}
    >
      {children}
    </div>
  );
}

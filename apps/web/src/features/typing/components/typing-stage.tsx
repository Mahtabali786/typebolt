"use client";

import type { TypingDisplay } from "@typinglab/shared";
import { gsap } from "gsap";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cx } from "@/lib/cx";

import { TYPING_FONT_VARIABLES } from "../lib/fonts";
import type { MotionPreset } from "../lib/motion";
import { patternLayer, stageTheme } from "../lib/themes";
import { BackgroundEffect } from "./background-effect";

/**
 * The themed area around a test and its result: applies the chosen theme (scoped token
 * overrides), custom accent, background pattern and font variables. A theme change fades
 * in rather than snapping.
 */
export function TypingStage({
  display,
  motion,
  className,
  bare = false,
  children,
}: {
  display: Pick<
    TypingDisplay,
    | "theme"
    | "accent"
    | "backgroundPattern"
    | "patternStyle"
    | "patternStrength"
    | "backgroundEffect"
    | "motion"
    | "particleEffects"
  >;
  motion: MotionPreset | null;
  className?: string;
  /**
   * No panel of its own: the page around it already carries the theme (the typing test
   * page), so the test sits directly on the page's background.
   */
  bare?: boolean;
  children: ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const shown = useRef(display.theme);
  const theme = stageTheme(display);
  const pattern = patternLayer(display);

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
      style={theme.style}
      className={cx(
        TYPING_FONT_VARIABLES,
        "relative isolate text-fg transition-colors duration-500",
        bare
          ? "bg-transparent"
          : cx(
              "rounded-[1.75rem] p-3 sm:p-6",
              // The site theme gets a faint tint so the stage still reads as one area.
              display.theme === "app" ? "bg-surface-muted/50" : "bg-bg",
            ),
        className,
      )}
    >
      {/* On the test's own page the app-wide layer (ChosenPattern) already draws it. */}
      {pattern && !bare && <PatternBackdrop pattern={pattern} page={false} />}
      <BackgroundEffect
        effect={display.backgroundEffect}
        motion={display.motion}
        still={motion === null}
        particles={display.particleEffects}
      />
      {children}
    </div>
  );
}

/**
 * The pattern backdrop: over the whole window on the test's own page (in <body>, behind
 * everything), or within the stage elsewhere.
 */
function PatternBackdrop({
  pattern,
  page,
}: {
  pattern: NonNullable<ReturnType<typeof patternLayer>>;
  page: boolean;
}) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!page) return;
    queueMicrotask(() => {
      setBody(document.body);
    });
  }, [page]);
  const layer = (
    <div
      aria-hidden="true"
      className={cx("tl-backdrop", page && "tl-backdrop-fixed")}
      style={pattern.style}
    >
      <div className="tl-pattern" data-pattern={pattern.pattern} />
    </div>
  );
  if (!page) return layer;
  return body ? createPortal(layer, body) : null;
}

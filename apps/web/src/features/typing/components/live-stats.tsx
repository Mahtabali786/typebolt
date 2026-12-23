"use client";

import type { ProgressAnimation, TypingDisplay } from "@typinglab/shared";
import { gsap } from "gsap";
import { memo, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

import { cx } from "@/lib/cx";
import { clock } from "@/lib/clock";

import { confetti } from "../lib/confetti";
import type { MotionPreset } from "../lib/motion";
import { animateElement } from "../lib/typing-effects";

/**
 * A number that rolls to its new value (GSAP), or simply changes with motion off. The
 * rolling copy is decorative; screen readers get the real value from the label.
 */
export function RollingNumber({
  value,
  decimals = 0,
  suffix = "",
  motion,
  className,
}: {
  value: number | null;
  decimals?: number;
  suffix?: string;
  motion: MotionPreset | null;
  className?: string;
}) {
  const element = useRef<HTMLSpanElement>(null);
  const shown = useRef({ value: value ?? 0 });
  const format = (number: number) => `${number.toFixed(decimals)}${suffix}`;

  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    if (value === null) {
      gsap.killTweensOf(shown.current);
      node.textContent = "–";
      return;
    }
    // Motion off, or a small change (the live speed while typing): straight to the value. A
    // roll rewrites the text every frame, and that repaint on every frame of a test slowed
    // each keystroke's way to the screen.
    if (!motion || Math.abs(value - shown.current.value) <= 12) {
      gsap.killTweensOf(shown.current);
      shown.current.value = value;
      node.textContent = format(value);
      return;
    }
    const tween = gsap.to(shown.current, {
      value,
      ...motion.count,
      overwrite: true,
      onUpdate: () => {
        node.textContent = format(shown.current.value);
      },
    });
    return () => {
      tween.kill();
    };
    // Only when the number changes: the clock re-renders ten times a second, and restarting
    // the roll on each render made it stutter.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- format derives from these
  }, [value, motion, decimals, suffix]);

  return (
    <span ref={element} aria-hidden="true" className={className}>
      {value === null ? "–" : format(value)}
    </span>
  );
}

function Card({
  label,
  title,
  icon,
  children,
}: {
  label: string;
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={title}
      className="relative min-w-0 flex-1 rounded-2xl bg-surface px-4 py-2 shadow-sm ring-1 ring-border/50 short:py-1"
    >
      <div className="sm:text text-xl font-semibold tabular-nums short:text-lg">{children}</div>
      <div className="mt-0.5 flex items-center gap-1 text-xs text-fg-muted short:mt-0">
        {icon}
        {label}
      </div>
    </div>
  );
}

export interface LiveStatsProps {
  display: Pick<
    TypingDisplay,
    "showTimer" | "showWpm" | "showAccuracy" | "showStreak" | "streakEffect" | "particleEffects"
  >;
  /** Seconds left (timed tests) or words done/total. */
  timer: { kind: "seconds"; value: number } | { kind: "words"; done: number; total: number };
  wpm: number | null;
  accuracy: number | null;
  streak: number;
  motion: MotionPreset | null;
}

/** Stat cards above the text; each can be switched off in Settings → Typing → Display. */
function LiveStatsView({ display, timer, wpm, accuracy, streak, motion }: LiveStatsProps) {
  const streakElement = useRef<HTMLDivElement>(null);
  const best = useRef(streak);

  // The streak as it grows (Settings → Motion): it pops, glows, or pops with confetti
  // every 25 in a row. Every 25 is a milestone: a bigger pop or glow.
  const effect = display.streakEffect;
  const particles = display.particleEffects;
  useLayoutEffect(() => {
    const element = streakElement.current;
    const previous = best.current;
    best.current = streak;
    if (!element || !motion || streak <= previous || effect === "none") return;
    const milestone = streak % 25 === 0;
    if (effect === "glow") {
      animateElement(
        element,
        "streak",
        [
          { textShadow: `0 0 ${milestone ? "18px" : "8px"} var(--tl-accent)` },
          { textShadow: "0 0 0 transparent" },
        ],
        { duration: milestone ? 900 : 450, easing: "ease-out" },
      );
      return;
    }
    gsap.fromTo(
      element,
      { scale: 1 + (milestone ? 0.45 : 0.18) * motion.k },
      {
        scale: 1,
        duration: milestone ? 0.7 : 0.35,
        ease: milestone ? "elastic.out(1, 0.4)" : "back.out(3)",
        overwrite: true,
      },
    );
    const card = element.closest<HTMLElement>("[role=group]");
    if (effect === "confetti" && milestone && particles && card) confetti(card, 18, 0.45);
  }, [streak, motion, effect, particles]);

  const timerLabel =
    timer.kind === "seconds"
      ? `${timer.value < 60 ? `${String(timer.value)} seconds` : clock(timer.value)} left`
      : `${String(timer.done)} of ${String(timer.total)} words done`;

  return (
    <div className="flex max-w-[345px]! flex-wrap gap-2 sm:flex-nowrap">
      {display.showTimer && (
        <Card
          label={timer.kind === "words" ? "words" : timer.value < 60 ? "seconds" : "time"}
          title={timerLabel}
        >
          <span className="text-accent" aria-hidden="true">
            {timer.kind === "seconds"
              ? timer.value < 60
                ? timer.value
                : clock(timer.value)
              : `${String(timer.done)}/${String(timer.total)}`}
          </span>
          <span className="sr-only">{timerLabel}</span>
        </Card>
      )}
      {display.showWpm && (
        <Card label="wpm" title="Words per minute">
          <RollingNumber value={wpm} motion={motion} />
          <span className="sr-only">{wpm === null ? "not started" : Math.round(wpm)}</span>
        </Card>
      )}
      {display.showAccuracy && (
        <Card label="accuracy" title="Accuracy">
          <RollingNumber value={accuracy} decimals={0} suffix="%" motion={motion} />
          <span className="sr-only">
            {accuracy === null ? "not started" : `${accuracy.toFixed(1)}%`}
          </span>
        </Card>
      )}
      {display.showStreak && (
        <Card
          label="streak"
          title="Correct keys in a row"
          icon={
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 fill-current">
              <path d="M12 2c1 3.5 5 5.6 5 10.2A5 5 0 0 1 12 17a5 5 0 0 1-5-4.8c0-2 1-3.4 2-4.4.3 1.5 1.1 2.4 2 2.7C10.6 7.8 11 4.6 12 2Zm0 20a7 7 0 0 1-7-7h2a5 5 0 0 0 10 0h2a7 7 0 0 1-7 7Z" />
            </svg>
          }
        >
          <div
            ref={streakElement}
            className={cx("inline-block origin-left", streak > 0 && "text-accent")}
          >
            {streak}
          </div>
        </Card>
      )}
    </div>
  );
}

/** A thin progress line under the stats (time used, or words done). */
const round = (value: number | null, step: number) =>
  value === null ? null : Math.round(value / step) * step;

/**
 * The live numbers: they come with every clock tick (ten a second), but re-render only when
 * what they show changes (whole WPM, accuracy to a tenth, the timer, the streak).
 */
export const LiveStats = memo(
  LiveStatsView,
  (a, b) =>
    a.display === b.display &&
    a.motion === b.motion &&
    a.streak === b.streak &&
    round(a.wpm, 1) === round(b.wpm, 1) &&
    round(a.accuracy, 0.1) === round(b.accuracy, 0.1) &&
    JSON.stringify(a.timer) === JSON.stringify(b.timer),
);

export function ProgressLine({
  progress,
  remainingMs = null,
  motion,
  animation = "smooth",
}: {
  progress: number;
  /**
   * Time left while a timed test runs. The bar then runs on the clock itself: one glide at
   * a constant speed to the end, set once and corrected only if it drifts, so it moves as
   * smoothly as the screen can draw instead of stepping with each 100 ms update.
   */
  remainingMs?: number | null;
  motion: MotionPreset | null;
  /** Smooth easing, a spring, or straight to the value (Settings → Motion). */
  animation?: ProgressAnimation;
}) {
  const bar = useRef<HTMLDivElement>(null);
  // The clock glide runs on the compositor (Web Animations on transform): no main-thread
  // work and no repaint per frame while typing.
  const clock = useRef<{ animation: Animation; end: number } | null>(null);
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    const scaleX = Math.min(1, Math.max(0, progress));
    if (remainingMs !== null && remainingMs > 0 && animation !== "instant") {
      const end = performance.now() + remainingMs;
      // Already gliding to the end on time: leave it alone (no restarts, no stutter).
      if (
        clock.current?.animation.playState === "running" &&
        Math.abs(clock.current.end - end) < 250
      )
        return;
      clock.current?.animation.cancel();
      gsap.killTweensOf(element);
      const glide = element.animate(
        [{ transform: `scaleX(${String(scaleX)})` }, { transform: "scaleX(1)" }],
        { duration: remainingMs, easing: "linear", fill: "forwards" },
      );
      clock.current = { animation: glide, end };
      return;
    }
    if (clock.current) {
      // Hand the bar back where the glide left it.
      const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
      gsap.set(element, { scaleX: matrix.a });
      clock.current.animation.cancel();
      clock.current = null;
    }
    if (!motion || animation === "instant") gsap.set(element, { scaleX, overwrite: true });
    else if (animation === "spring") {
      gsap.to(element, { scaleX, duration: 0.6, ease: "back.out(2.5)", overwrite: true });
    } else gsap.to(element, { scaleX, duration: 0.25, ease: "power2.out", overwrite: true });
  }, [progress, remainingMs, motion, animation]);
  useEffect(
    () => () => {
      clock.current?.animation.cancel();
    },
    [],
  );
  return (
    <div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-surface-muted">
      <div
        ref={bar}
        className="h-full origin-left scale-x-0 rounded-full bg-accent will-change-transform"
      />
    </div>
  );
}

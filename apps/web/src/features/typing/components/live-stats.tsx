"use client";

import type { TypingDisplay } from "@typinglab/shared";
import { gsap } from "gsap";
import { useLayoutEffect, useRef, type ReactNode } from "react";

import { cx } from "@/lib/cx";

import type { MotionPreset } from "../lib/motion";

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
    if (!motion) {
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
  });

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
      className="min-w-0 flex-1 rounded-2xl bg-surface px-4 py-3 shadow-sm ring-1 ring-border/50"
    >
      <div className="text-2xl font-semibold tabular-nums sm:text-3xl">{children}</div>
      <div className="mt-0.5 flex items-center gap-1 text-xs text-fg-muted">
        {icon}
        {label}
      </div>
    </div>
  );
}

export interface LiveStatsProps {
  display: Pick<TypingDisplay, "showTimer" | "showWpm" | "showAccuracy" | "showStreak">;
  /** Seconds left (timed tests) or words done/total. */
  timer: { kind: "seconds"; value: number } | { kind: "words"; done: number; total: number };
  wpm: number | null;
  accuracy: number | null;
  streak: number;
  motion: MotionPreset | null;
}

/** Stat cards above the text; each can be switched off in Settings → Typing → Display. */
export function LiveStats({ display, timer, wpm, accuracy, streak, motion }: LiveStatsProps) {
  const streakElement = useRef<HTMLDivElement>(null);
  const best = useRef(streak);

  // The streak bounces as it grows, and gives a bigger hop every 25 in a row.
  useLayoutEffect(() => {
    const element = streakElement.current;
    const previous = best.current;
    best.current = streak;
    if (!element || !motion || streak <= previous) return;
    const milestone = streak % 25 === 0;
    gsap.fromTo(
      element,
      { scale: milestone ? 1.45 : 1.18 },
      {
        scale: 1,
        duration: milestone ? 0.7 : 0.35,
        ease: milestone ? "elastic.out(1, 0.4)" : "back.out(3)",
      },
    );
  }, [streak, motion]);

  const timerLabel =
    timer.kind === "seconds"
      ? `${String(timer.value)} seconds left`
      : `${String(timer.done)} of ${String(timer.total)} words done`;

  return (
    <div className="flex flex-wrap gap-2.5 sm:flex-nowrap">
      {display.showTimer && (
        <Card label={timer.kind === "seconds" ? "seconds" : "words"} title={timerLabel}>
          <span className="text-accent" aria-hidden="true">
            {timer.kind === "seconds"
              ? timer.value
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
export function ProgressLine({
  progress,
  motion,
}: {
  progress: number;
  motion: MotionPreset | null;
}) {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!bar.current) return;
    const scaleX = Math.min(1, Math.max(0, progress));
    if (motion)
      gsap.to(bar.current, { scaleX, duration: 0.3, ease: "power1.out", overwrite: true });
    else gsap.set(bar.current, { scaleX });
  }, [progress, motion]);
  return (
    <div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-surface-muted">
      <div ref={bar} className="h-full origin-left scale-x-0 rounded-full bg-accent" />
    </div>
  );
}

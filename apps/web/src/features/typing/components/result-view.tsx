"use client";

import type { KeyboardLayout, TypingResult } from "@typinglab/shared";
import { gsap } from "gsap";
import { useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";

import type { SavingState } from "../hooks/use-result-saving";
import { confetti } from "../lib/confetti";
import { weakestKeys } from "../lib/insights";
import type { MotionPreset } from "../lib/motion";
import { GridBoard } from "./grid-board";
import { ResultStatus } from "./result-status";
import { SpeedChart } from "./speed-chart";

function Stat({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: "error";
}) {
  return (
    <div className="flex flex-col rounded-2xl bg-surface px-4 py-3 shadow-sm ring-1 ring-border/50">
      <p className="text-[11px] font-medium tracking-wide text-fg-muted uppercase">{label}</p>
      <p
        className={cx("mt-1 text-2xl font-semibold tabular-nums", tone === "error" && "text-error")}
      >
        {value}
      </p>
      {detail && <p className="mt-0.5 text-xs text-fg-subtle tabular-nums">{detail}</p>}
    </div>
  );
}

export interface ResultViewProps {
  result: TypingResult;
  label: string;
  layout: KeyboardLayout;
  onNext: () => void;
  /** Omitted where the same text can't be replayed (practice drills are issued once). */
  onRetry?: () => void;
  saving: SavingState;
  nextLabel?: string;
  /** Reveal animation (null or absent: none). */
  motion?: MotionPreset | null;
  /** Confetti for a new best (Settings → Motion → Particle effects). */
  particles?: boolean;
}

/** The result of one test: headline numbers, speed over time and where the errors were. */
export function ResultView({
  result,
  label,
  layout,
  onNext,
  onRetry,
  saving,
  nextLabel = "Next test",
  motion = null,
  particles = true,
}: ResultViewProps) {
  const [copied, setCopied] = useState(false);
  const root = useRef<HTMLElement>(null);
  const headline = useRef<HTMLParagraphElement>(null);
  const celebrated = useRef(false);

  // The reveal: sections rise in one after another, the speed counts up, the chart draws.
  useLayoutEffect(() => {
    const section = root.current;
    if (!motion || !section) return;
    const { y, ...timing } = motion.enter;
    const context = gsap.context(() => {
      gsap.fromTo(
        "[data-enter]",
        { y, opacity: 0 },
        { y: 0, opacity: 1, ...timing, clearProps: "transform,opacity" },
      );
      const counter = { value: 0 };
      const number = headline.current;
      if (number) {
        gsap.to(counter, {
          value: result.wpm,
          duration: 1.1,
          ease: "power3.out",
          onUpdate: () => {
            number.textContent = String(Math.round(counter.value));
          },
        });
      }
      for (const line of section.querySelectorAll<SVGPathElement>("path[data-series]")) {
        const length = line.getTotalLength();
        gsap.fromTo(
          line,
          { strokeDasharray: length, strokeDashoffset: length },
          {
            strokeDashoffset: 0,
            duration: 1.2,
            ease: "power2.inOut",
            delay: 0.3,
            clearProps: "strokeDasharray,strokeDashoffset",
          },
        );
      }
    }, section);
    return () => {
      context.revert();
    };
  }, [motion, result]);

  // A new personal best gets confetti (once).
  const isBest = saving.status === "saved" && saving.submission.personalBest.isNew;
  useLayoutEffect(() => {
    if (!isBest || !motion || !particles || celebrated.current || !headline.current?.parentElement)
      return;
    celebrated.current = true;
    confetti(headline.current.parentElement);
  }, [isBest, motion, particles]);
  const weak = weakestKeys(result.keyStats);
  const anyErrors = weak.some((key) => key.errorRate > 0);
  const slowest = Math.max(1, ...weak.map((key) => key.averageLatencyMs));
  const wrong = result.incorrectChars + result.extraChars + result.missedChars;

  const share = async () => {
    const summary = `TypingLab · ${String(Math.round(result.wpm))} wpm · ${result.accuracy.toFixed(1)}% accuracy · ${label}`;
    await navigator.clipboard.writeText(summary).catch(() => undefined);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  return (
    <section ref={root} aria-labelledby="result-heading" className="flex flex-col gap-8">
      {/* The headline numbers beside the speed chart. */}
      <div
        data-enter
        className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]"
      >
        <div className="flex flex-row flex-wrap gap-x-10 gap-y-6 lg:flex-col lg:justify-center">
          <div className="relative">
            <h2 id="result-heading" className="text-sm text-fg-muted">
              wpm
            </h2>
            <p
              ref={headline}
              className="text-7xl leading-none font-bold tracking-tight text-accent tabular-nums sm:text-8xl"
            >
              {Math.round(result.wpm)}
            </p>
          </div>
          <div>
            <p className="text-sm text-fg-muted">accuracy</p>
            <p className="text-5xl leading-none font-bold tracking-tight text-accent tabular-nums">
              {Math.round(result.accuracy)}%
            </p>
          </div>
          <p className="text-xs text-fg-muted lg:mt-2">{label}</p>
        </div>
        <div className="min-w-0 rounded-3xl bg-surface p-4 shadow-sm ring-1 ring-border/50 sm:p-5">
          <SpeedChart history={result.history} />
        </div>
      </div>

      <div data-enter className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Raw" value={String(Math.round(result.rawWpm))} detail="wpm before errors" />
        <Stat
          label="Accuracy"
          value={`${result.accuracy.toFixed(1)}%`}
          detail={`${String(result.errors)} errors`}
        />
        <Stat label="Consistency" value={`${String(Math.round(result.consistency))}%`} />
        <Stat
          label="Characters"
          value={`${String(result.correctChars)}/${String(wrong)}`}
          detail="correct / wrong"
        />
        <Stat
          label="Corrections"
          value={String(result.backspaces)}
          detail={`${String(result.wordsCompleted)} words`}
        />
        <Stat
          label="Time"
          value={`${(result.durationMs / 1000).toFixed(1)}s`}
          detail={`${String(Math.round(result.cpm))} cpm`}
        />
      </div>

      <div data-enter className="flex flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={onNext}>
            {nextLabel}{" "}
            <kbd className="rounded border border-accent-fg/30 px-1 font-mono text-[11px]">tab</kbd>
          </Button>
          {onRetry && (
            <Button variant="secondary" onClick={onRetry}>
              Retry same text{" "}
              <kbd className="rounded border border-border px-1 font-mono text-[11px]">
                shift tab
              </kbd>
            </Button>
          )}
          <Button variant="ghost" onClick={() => void share()}>
            {copied ? "Copied" : "Copy result"}
          </Button>
        </div>
        <ResultStatus saving={saving} />
      </div>

      <div
        data-enter
        className="grid items-start gap-8 border-t border-border pt-8 lg:grid-cols-[auto_1fr]"
      >
        {" "}
        <div className="flex flex-col gap-2">
          <GridBoard mode="HEAT" layout={layout} keyStats={result.keyStats} />
          <p className="text-xs text-fg-muted">Dot size shows error rate</p>
        </div>
        <div className="max-w-sm">
          <h3 className="text-lg font-semibold">
            {anyErrors ? "Keys costing you most" : "Your slowest keys"}
          </h3>
          {weak.length === 0 ? (
            <p className="mt-2 text-sm text-fg-muted">
              Type a little longer to see which keys slow you down.
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {weak.map((key) => {
                const share = anyErrors
                  ? Math.min(1, key.errorRate * 4)
                  : key.averageLatencyMs / slowest;
                return (
                  <li
                    key={key.key}
                    className="grid grid-cols-[1.5rem_1fr_4rem] items-center gap-3 text-sm"
                  >
                    <span className="font-mono font-semibold">{key.key}</span>
                    <span
                      className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
                      aria-hidden="true"
                    >
                      <span
                        className={
                          anyErrors
                            ? "block h-full rounded-full bg-error"
                            : "block h-full rounded-full bg-accent"
                        }
                        style={{ width: `${String(Math.round(share * 100))}%` }}
                      />
                    </span>
                    <span className="text-end text-fg-muted tabular-nums">
                      {anyErrors
                        ? `${(key.errorRate * 100).toFixed(1)}%`
                        : `${String(Math.round(key.averageLatencyMs))} ms`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {weak.length > 0 && (
            <p className="mt-4 text-xs text-fg-muted">
              {anyErrors
                ? "Error rate per key in this test."
                : "No mistakes. Average time before each key, slowest first."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

"use client";

import type { KeyboardLayout, TypingResult } from "@typinglab/shared";
import { gsap } from "gsap";
import { useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import type { SavingState } from "../hooks/use-result-saving";
import { weakestKeys } from "../lib/insights";
import type { MotionPreset } from "../lib/motion";
import { GridBoard } from "./grid-board";
import { ResultStatus } from "./result-status";
import { SpeedChart } from "./speed-chart";

function Stat({ label, value, tone }: { label: string; value: string; tone?: "error" }) {
  return (
    <div className="rounded-2xl bg-surface px-4 py-3 shadow-sm ring-1 ring-border/50">
      <p className="text-xs text-fg-muted">{label}</p>
      <p className="mt-0.5 text-2xl font-semibold tabular-nums">
        {tone === "error" ? <span className="text-error">{value}</span> : value}
      </p>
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
}

const CONFETTI_COLOURS = ["#f4c0d1", "#fac775", "#9fe1cb", "#b5d4f4", "#cecbf6", "#c0dd97"];

/** A short burst of confetti from an element (decorative; removed when done). */
function celebrate(origin: HTMLElement) {
  const pieces = Array.from({ length: 48 }, (_, index) => {
    const piece = document.createElement("span");
    piece.setAttribute("aria-hidden", "true");
    piece.style.cssText = `position:absolute;left:50%;top:40%;width:8px;height:${String(
      6 + (index % 3) * 3,
    )}px;border-radius:2px;pointer-events:none;background:${
      CONFETTI_COLOURS[index % CONFETTI_COLOURS.length] ?? "#fac775"
    }`;
    origin.appendChild(piece);
    return piece;
  });
  const timeline = gsap.timeline({
    onComplete: () => {
      for (const piece of pieces) piece.remove();
    },
  });
  pieces.forEach((piece, index) => {
    const angle = (index / pieces.length) * Math.PI * 2;
    const reach = 90 + ((index * 37) % 120);
    timeline.to(
      piece,
      {
        x: Math.cos(angle) * reach,
        y: Math.sin(angle) * reach - 40,
        rotation: (index * 47) % 360,
        duration: 0.7,
        ease: "power3.out",
      },
      0,
    );
    timeline.to(piece, { y: "+=120", opacity: 0, duration: 0.9, ease: "power1.in" }, 0.6);
  });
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
    if (!isBest || !motion || celebrated.current || !headline.current?.parentElement) return;
    celebrated.current = true;
    celebrate(headline.current.parentElement);
  }, [isBest, motion]);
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
    <section ref={root} aria-labelledby="result-heading" className="flex flex-col gap-10">
      <div data-enter className="flex flex-col gap-6">
        <p className="text-sm text-fg-muted">{label}</p>
        <div className="flex flex-wrap items-end gap-x-8 gap-y-5">
          <div className="relative">
            <h2 id="result-heading" className="text-sm text-fg-muted">
              Words per minute
            </h2>
            <p
              ref={headline}
              className="text-7xl leading-none font-bold tracking-tight text-accent tabular-nums sm:text-8xl"
            >
              {Math.round(result.wpm)}
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-4">
            <Stat label="Accuracy" value={`${result.accuracy.toFixed(1)}%`} />
            <Stat label="Raw" value={String(Math.round(result.rawWpm))} />
            <Stat label="Consistency" value={`${String(Math.round(result.consistency))}%`} />
            <Stat label="Characters" value={`${String(result.correctChars)} / ${String(wrong)}`} />
            <Stat label="Time" value={`${(result.durationMs / 1000).toFixed(1)}s`} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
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
        <dl className="grid max-w-2xl grid-cols-2 gap-x-8 gap-y-1 text-sm sm:grid-cols-4">
          {[
            ["Correct characters", result.correctChars],
            [
              "Incorrect characters",
              result.incorrectChars + result.extraChars + result.missedChars,
            ],
            ["Total errors", result.errors],
            ["Corrections", result.backspaces],
            ["Words completed", result.wordsCompleted],
            ["Duration", `${(result.durationMs / 1000).toFixed(1)}s`],
            ["CPM", Math.round(result.cpm)],
            ["Raw CPM", Math.round(result.rawCpm)],
          ].map(([name, value]) => (
            <div key={name} className="flex justify-between border-b border-border py-1">
              <dt className="text-fg-muted">{name}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div data-enter className="flex flex-col gap-4">
        <h3 className="text-lg font-semibold">Speed through the test</h3>
        <SpeedChart history={result.history} />
      </div>

      <div
        data-enter
        className="grid items-start gap-8 border-t border-border pt-8 lg:grid-cols-[auto_1fr]"
      >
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

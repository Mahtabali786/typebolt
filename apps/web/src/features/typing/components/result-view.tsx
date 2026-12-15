"use client";

import type { KeyboardLayout, TypingResult } from "@typinglab/shared";
import { gsap } from "gsap";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";

import type { SavingState } from "../hooks/use-result-saving";
import type { CelebrationOptions } from "../lib/celebrations";
import { drillHrefForKey, keyBreakdown, type KeyDetail } from "../lib/insights";
import type { MotionPreset } from "../lib/motion";
import { CelebrationCanvas, type CelebrationHandle } from "./celebration-canvas";
import { GridBoard } from "./grid-board";
import { PracticeKeysCard } from "./practice-keys-card";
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
  /** A celebration for a new best (Settings → Motion → Particle effects), where `records` isn't given. */
  particles?: boolean;
  /**
   * New personal records this result set (Settings → Milestones → Personal-record
   * celebrations): each celebrates around its figure. Null: records aren't celebrated.
   */
  records?: { wpm: boolean; accuracy: boolean } | null;
  celebration?: CelebrationOptions;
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
  records,
  celebration = { intensity: "medium", durationMs: 1400 },
}: ResultViewProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const root = useRef<HTMLElement>(null);
  const headline = useRef<HTMLParagraphElement>(null);
  const accuracyFigure = useRef<HTMLParagraphElement>(null);
  const stage = useRef<CelebrationHandle>(null);
  const celebrated = useRef(false);
  const recordTimers = useRef<number[]>([]);
  useEffect(
    () => () => {
      for (const timer of recordTimers.current) window.clearTimeout(timer);
      recordTimers.current = [];
      // Cancelled before it played (a remount): it may play again.
      celebrated.current = false;
    },
    [],
  );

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

  // A new personal record celebrates around its figure (once): speed, then accuracy. The
  // account's own record (once saved) counts as a new speed record too.
  const accountBest = saving.status === "saved" && saving.submission.personalBest.isNew;
  const speedRecord =
    records === undefined
      ? particles && accountBest
      : records !== null && (records.wpm || accountBest);
  const accuracyRecord = records?.accuracy ?? false;
  useEffect(() => {
    if (!motion || celebrated.current || (!speedRecord && !accuracyRecord)) return;
    celebrated.current = true;
    const at = (element: HTMLElement | null) => {
      if (!element) return null;
      const box = element.getBoundingClientRect();
      return { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
    };
    // After the figures have risen into place.
    let delay = 450;
    if (speedRecord) {
      recordTimers.current.push(
        window.setTimeout(() => {
          const point = at(headline.current);
          if (point) stage.current?.play("record-wpm", point, celebration);
        }, delay),
      );
      delay += 600;
    }
    if (accuracyRecord) {
      recordTimers.current.push(
        window.setTimeout(() => {
          const point = at(accuracyFigure.current);
          if (point) stage.current?.play("record-accuracy", point, celebration);
        }, delay),
      );
    }
  }, [motion, speedRecord, accuracyRecord, celebration]);
  const breakdown = keyBreakdown(result.keyStats);
  const wrong = result.incorrectChars + result.extraChars + result.missedChars;

  const share = async () => {
    const summary = `TypeBolt · ${String(Math.round(result.wpm))} wpm · ${result.accuracy.toFixed(1)}% accuracy · ${label}`;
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
        <div className="relative flex flex-row flex-wrap gap-x-10 gap-y-6 lg:flex-col lg:justify-center">
          {/* Record celebrations stay around the figures. */}
          <CelebrationCanvas
            ref={stage}
            style={{ left: -48, top: -48, width: "calc(100% + 96px)", height: "calc(100% + 96px)" }}
          />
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
            <p
              ref={accuracyFigure}
              className="text-5xl leading-none font-bold tracking-tight text-accent tabular-nums"
            >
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
        {/* Room for the saved result's details from the start: when saving finishes, the
            personal best appears in place instead of pushing everything below down. */}
        <div
          className={cx(
            "flex w-full flex-col items-center",
            saving.status !== "guest" && "min-h-28",
          )}
        >
          <ResultStatus saving={saving} />
        </div>
      </div>

      <div
        data-enter
        className="grid items-start gap-8 border-t border-border pt-8 lg:grid-cols-[auto_1fr]"
      >
        <GridBoard
          mode="HEAT"
          layout={layout}
          keyStats={result.keyStats}
          onKeySelect={(char) => {
            const href = drillHrefForKey(char);
            if (href) router.push(href);
          }}
        />
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-1">
          <KeyList
            title="Most errors"
            empty="No mistakes on any key. Clean run."
            keys={breakdown.errors}
            tone="error"
            share={(key) => Math.min(1, key.errorRate / 0.25)}
            value={(key) => `${(key.errorRate * 100).toFixed(0)}%`}
            detail={(key) =>
              `${String(key.errors)} of ${String(key.presses)} ${key.presses === 1 ? "press" : "presses"}`
            }
          />
          <KeyList
            title="Slowest keys"
            empty="Type a little longer to see which keys slow you down."
            keys={breakdown.slowest}
            tone="accent"
            share={(key) =>
              key.averageLatencyMs / Math.max(1, breakdown.slowest[0]?.averageLatencyMs ?? 1)
            }
            value={(key) => `${String(Math.round(key.averageLatencyMs))} ms`}
            detail={(key) =>
              breakdown.averageLatencyMs > 0
                ? `${(key.averageLatencyMs / breakdown.averageLatencyMs).toFixed(1)}× your average`
                : ""
            }
          />
        </div>
      </div>

      <PracticeKeysCard keyStats={result.keyStats} signedIn={saving.status !== "guest"} />
    </section>
  );
}

/** One of the lists beside the heat map: a key, a bar, its figure and what it means. */
function KeyList({
  title,
  empty,
  keys,
  tone,
  share,
  value,
  detail,
}: {
  title: string;
  empty: string;
  keys: KeyDetail[];
  tone: "error" | "accent";
  share: (key: KeyDetail) => number;
  value: (key: KeyDetail) => string;
  detail: (key: KeyDetail) => string;
}) {
  return (
    <div className="min-w-0">
      <h3 className="text-base font-semibold">{title}</h3>
      {keys.length === 0 ? (
        <p className="mt-2 text-sm text-fg-muted">{empty}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2.5">
          {keys.map((key) => (
            <li key={key.key} className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 text-sm">
              <KeyChip char={key.key} tone={tone} />
              <span className="flex min-w-0 flex-col gap-1">
                <span
                  className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
                  aria-hidden="true"
                >
                  <span
                    className={cx(
                      "block h-full rounded-full",
                      tone === "error" ? "bg-error" : "bg-accent",
                    )}
                    style={{ width: `${String(Math.max(6, Math.round(share(key) * 100)))}%` }}
                  />
                </span>
                <span className="truncate text-xs text-fg-muted">{detail(key)}</span>
              </span>
              <span className="text-end font-medium tabular-nums">{value(key)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A key in the lists: opens a drill for it, where there is one. */
function KeyChip({ char, tone }: { char: string; tone: "error" | "accent" }) {
  const className = cx(
    "flex size-8 items-center justify-center rounded-md border font-mono font-semibold uppercase",
    tone === "error"
      ? "border-error/40 bg-error/10 text-error"
      : "border-accent/40 bg-accent-soft text-accent",
  );
  const href = drillHrefForKey(char);
  if (!href) return <span className={className}>{char}</span>;
  return (
    <Link
      href={href}
      className={cx(className, "transition hover:ring-2 hover:ring-accent")}
      aria-label={`Drill the ${char.toUpperCase()} key`}
      title="Drill this key"
    >
      {char}
    </Link>
  );
}

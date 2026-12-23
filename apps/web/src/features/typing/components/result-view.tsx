"use client";

import {
  countsForRecords,
  levelInfo,
  wpmImpact,
  type KeyboardLayout,
  type TypingResult,
} from "@typinglab/shared";
import { gsap } from "gsap";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";
import { shortTime } from "@/lib/clock";
import { track } from "@/lib/track";
import { CelebrationCanvas as FinishCelebration } from "@/features/multiplayer/components/finish-celebration";
import { useAppearanceStore } from "@/stores/appearance-store";

import type { SavingState } from "../hooks/use-result-saving";
import type { CelebrationOptions } from "../lib/celebrations";
import { drillHrefForKey, keyBreakdown, type KeyDetail } from "../lib/insights";
import type { MotionPreset } from "../lib/motion";
import { CelebrationCanvas, type CelebrationHandle } from "./celebration-canvas";
import { GridBoard } from "./grid-board";
import { KeyImpactChart } from "./key-impact-chart";
import { PracticeKeysCard } from "./practice-keys-card";
import { SavedDetails, SavingNote, ShareButton } from "./result-status";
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
    <div className="flex flex-col rounded-2xl border border-border bg-surface px-4 py-3 shadow-sm">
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

const LAST_KEY = "tl_last_result";

/**
 * The speed change since the previous test with the same setup (this browser), and this
 * result kept as the next one's comparison. Null for a first test or a different setup.
 */
function useLastAttemptDelta(result: TypingResult, label: string): number | null {
  const [delta] = useState(() => {
    try {
      const raw = localStorage.getItem(LAST_KEY);
      const last = raw
        ? (JSON.parse(raw) as { wpm?: unknown; label?: unknown; at?: unknown })
        : null;
      if (last?.label !== label || typeof last.wpm !== "number") return null;
      // The same result shown again (a remount) isn't a new attempt.
      if (last.at === result.durationMs + result.wpm) return null;
      return result.wpm - last.wpm;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        LAST_KEY,
        JSON.stringify({ wpm: result.wpm, label, at: result.durationMs + result.wpm }),
      );
    } catch {
      // Storage off: no comparison next time.
    }
  }, [result, label]);
  return delta;
}

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Progress through the current level. */
function LevelBar({ progress, className }: { progress: number; className?: string }) {
  return (
    <span
      className={cx("block h-1.5 overflow-hidden rounded-full bg-surface-muted", className)}
      aria-hidden="true"
    >
      <span
        className="block h-full rounded-full bg-accent"
        style={{ width: `${String(Math.max(3, Math.round(progress * 100)))}%` }}
      />
    </span>
  );
}

const ICON = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function TrendIcon({ up }: { up: boolean }) {
  return (
    <svg
      {...ICON}
      width={30}
      height={30}
      className={cx("mb-1", up ? "text-success" : "rotate-90 text-fg-subtle")}
    >
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M14 7h7v7" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg {...ICON} width={14} height={14}>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </svg>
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
/** Results whose finish was celebrated: shown again (a remount), they don't play twice. */
const finishCelebrated = new WeakSet<TypingResult>();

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
  const lastDelta = useLastAttemptDelta(result, label);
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
  // An empty or junk run is never celebrated, even as the first result of its kind.
  const realRun = countsForRecords(result);
  const speedRecord =
    realRun &&
    (records === undefined
      ? particles && accountBest
      : records !== null && (records.wpm || accountBest));
  const accuracyRecord = realRun && (records?.accuracy ?? false);

  // The race winner's finish celebration over the whole screen, once per result: falling
  // confetti and fireworks for every finished test. Not for an empty or junk run, in Focus
  // mode, or with motion (or particles) off. Light mode doesn't stop it: it turns on by
  // itself on battery to keep typing smooth, and this plays only once the typing is over.
  const experience = useAppearanceStore((state) => state.appearance.mode);
  const [fresh] = useState(() => !finishCelebrated.has(result));
  useEffect(() => {
    finishCelebrated.add(result);
  }, [result]);
  const confetti = fresh && motion !== null && particles && experience !== "focus" && realRun;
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
  // Not for a junk run: nearly everything in it was a mistake, on every key.
  const impact = realRun ? wpmImpact(result.keyStats, result) : null;
  const breakdown = keyBreakdown(result.keyStats);
  // The share of all presses that were mistakes: what "over average" is measured against.
  const totals = Object.entries(result.keyStats)
    .filter(([key]) => key.trim() !== "")
    .reduce(
      (sum, [, stat]) => ({
        presses: sum.presses + stat.presses,
        errors: sum.errors + stat.errors,
      }),
      { presses: 0, errors: 0 },
    );
  const averageErrorRate = totals.presses > 0 ? totals.errors / totals.presses : 0;
  const wrong = result.incorrectChars + result.extraChars + result.missedChars;

  const share = async () => {
    const summary = `TypeBolt · ${String(Math.round(result.wpm))} wpm · ${result.accuracy.toFixed(1)}% accuracy · ${label}`;
    await navigator.clipboard.writeText(summary).catch(() => undefined);
    track("result_shared", { via: "text" });
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  const submission = saving.status === "saved" ? saving.submission : null;
  const level = submission?.progression ? levelInfo(submission.progression.total) : null;
  const best = submission?.personalBest.comparable ? submission.personalBest.previous : null;
  const verified = submission?.integrity.status === "VERIFIED";
  const gained = level && submission?.progression ? submission.progression.gained : null;
  const shareable =
    submission && verified && !submission.practice && !submission.lesson
      ? submission.attemptId
      : null;
  const showBest = submission !== null && (best !== null || submission.personalBest.isNew);
  const consistencyNote =
    result.consistency >= 75
      ? "stable pacing"
      : result.consistency >= 55
        ? "some swings"
        : "uneven pacing";

  return (
    <section
      ref={root}
      aria-labelledby="result-heading"
      className="mx-auto flex w-full max-w-5xl flex-col gap-5"
    >
      {/* The headline: speed and accuracy beside the timeline. */}
      <div
        data-enter
        className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] lg:gap-10"
      >
        <div className="relative flex flex-row flex-wrap items-end gap-x-10 gap-y-4 lg:flex-col lg:flex-nowrap lg:items-start lg:justify-between lg:gap-6 lg:py-10">
          {/* The race winner's celebration: confetti and fireworks. */}
          {confetti && <FinishCelebration place={1} enabled />}
          {/* Record celebrations stay around the figures. */}
          <CelebrationCanvas
            ref={stage}
            style={{ left: -48, top: -48, width: "calc(100% + 96px)", height: "calc(100% + 96px)" }}
          />
          <div className="flex flex-col gap-1">
            <h2 id="result-heading" className="text-sm text-fg-muted">
              wpm
            </h2>
            <div className="flex items-end gap-3">
              <p
                ref={headline}
                data-celebration-origin=""
                className="text-7xl leading-[0.85] font-bold tracking-tight text-accent tabular-nums sm:text-8xl lg:text-[7.5rem]"
              >
                {Math.round(result.wpm)}
              </p>
              {lastDelta !== null && Math.abs(lastDelta) >= 1 && (
                <span
                  title={`${lastDelta > 0 ? "+" : "−"}${String(Math.round(Math.abs(lastDelta)))} WPM vs your last attempt`}
                >
                  <TrendIcon up={lastDelta > 0} />
                  <span className="sr-only">
                    {lastDelta > 0 ? "Up" : "Down"} {Math.round(Math.abs(lastDelta))} WPM on your
                    last attempt
                  </span>
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-sm text-fg-muted">accuracy</p>
            <p
              ref={accuracyFigure}
              className="text-5xl leading-[0.9] font-bold tracking-tight text-accent tabular-nums sm:text-6xl lg:text-7xl"
            >
              {Math.round(result.accuracy)}%
            </p>
          </div>
          <p className="w-full text-xs text-fg-muted">{label}</p>
        </div>

        <div className="min-w-0 rounded-3xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <SpeedChart history={result.history} />
        </div>
      </div>

      <div data-enter className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Raw" value={String(Math.round(result.rawWpm))} detail="wpm before errors" />
        <Stat
          label="Accuracy"
          value={`${result.accuracy.toFixed(1)}%`}
          detail={`${String(result.errors)} ${result.errors === 1 ? "error" : "errors"}`}
        />
        <Stat
          label="Consistency"
          value={`${String(Math.round(result.consistency))}%`}
          detail={consistencyNote}
        />
        <Stat
          label="Characters"
          value={`${String(result.correctChars)} / ${String(wrong)}`}
          detail="correct / wrong"
        />
        <Stat
          label="Corrections"
          value={String(result.backspaces)}
          detail={`${String(result.wordsCompleted)} words`}
        />
        <Stat
          label="Time"
          value={shortTime(result.durationMs / 1000, { decimals: 1 })}
          detail={`${String(Math.round(result.cpm))} cpm`}
        />
      </div>

      {/* What to do next, then what the result earned. */}
      <div data-enter className="flex flex-col items-center gap-3 border-b border-border pb-6">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button onClick={onNext}>
            {nextLabel}{" "}
            <kbd className="rounded bg-accent-fg/15 px-1.5 font-mono text-[11px]">tab</kbd>
          </Button>
          {onRetry && (
            <Button variant="secondary" onClick={onRetry}>
              Retry same text{" "}
              <kbd className="rounded bg-surface-muted px-1.5 font-mono text-[11px]">shift tab</kbd>
            </Button>
          )}
          <Button variant="ghost" onClick={() => void share()}>
            <CopyIcon /> {copied ? "Copied" : "Copy result"}
          </Button>
        </div>
        {submission !== null && !realRun && submission.integrity.status === "VERIFIED" && (
          <p className="text-center text-sm text-fg-muted">
            Saved, but not counted for records, XP or badges: too many mistakes.
          </p>
        )}
        {showBest && (
          <p className="text-center text-sm text-fg-muted">
            {submission.personalBest.isNew ? (
              <>
                <span className="font-semibold text-accent">New personal best!</span>
                {best ? ` Previous: ${best.wpm.toFixed(1)} wpm.` : " First result for this setup."}
              </>
            ) : best ? (
              <>
                Personal best for this setup:{" "}
                <span className="font-semibold text-fg">{best.wpm.toFixed(1)} wpm</span> at{" "}
                {best.accuracy.toFixed(1)}% ({shortDate(best.achievedAt)}) —{" "}
                {best.wpm - result.wpm < 0.05
                  ? "matched."
                  : `${(best.wpm - result.wpm).toFixed(1)} wpm to go.`}
              </>
            ) : null}
          </p>
        )}
        {gained !== null || shareable ? (
          <div className="flex flex-col items-center gap-3">
            {level && gained !== null && (
              <span
                className="flex items-center gap-2.5 text-sm"
                title={
                  level.toNext === null
                    ? "Top level reached"
                    : `${String(level.toNext)} XP to ${levelInfo(level.xp + level.toNext).label}`
                }
              >
                <span className="rounded-full bg-accent-soft px-2.5 py-1 font-semibold text-accent">
                  +{gained} XP
                </span>
                <span className="font-medium">{level.label}</span>
                <LevelBar progress={level.progress} className="w-24" />
              </span>
            )}
            {shareable && <ShareButton attemptId={shareable} compact />}
          </div>
        ) : (
          <SavingNote saving={saving} />
        )}
      </div>

      <SavedDetails saving={saving} />

      {/* Where the time and the mistakes went. */}
      <div
        data-enter
        className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10"
      >
        <div className="flex min-w-0 flex-col gap-8">
          <div className="@container flex min-w-0 flex-col gap-4">
            <h3 className="sr-only">Keyboard heatmap</h3>
            <GridBoard
              mode="HEAT"
              layout={layout}
              keyStats={result.keyStats}
              // Keys sized from the column: the board is about 17.6 key units wide with its case.
              className="[--u:min(2.05rem,calc(100cqw/17.6))]!"
              onKeySelect={(char) => {
                const href = drillHrefForKey(char);
                if (href) router.push(href);
              }}
            />
          </div>
          {impact && (
            <section aria-labelledby="impact-heading" className="flex flex-col gap-4">
              <h3 id="impact-heading" className="text-base font-semibold">
                Speed lost per key
              </h3>
              <KeyImpactChart impact={impact} />
            </section>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <KeyList
            title="Most errors"
            empty="No mistakes on any key. Clean run."
            keys={breakdown.errors}
            tone="error"
            share={(key) => key.errorRate / Math.max(1e-6, breakdown.errors[0]?.errorRate ?? 1)}
            value={(key) => `${(key.errorRate * 100).toFixed(0)}%`}
            detail={(key) => {
              const presses = `${String(key.errors)} of ${String(key.presses)} ${key.presses === 1 ? "press" : "presses"}`;
              const over = (key.errorRate - averageErrorRate) * 100;
              return over >= 1 ? `${presses} · +${over.toFixed(0)}% over your average` : presses;
            }}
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

      <PracticeKeysCard
        keyStats={result.keyStats}
        signedIn={saving.status !== "guest"}
        impact={impact}
      />
    </section>
  );
}

/** One of the lists beside the heat map: a key, a bar with its figure, what it means. */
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
  /** 0–1: how full the key's bar is. */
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
        <ul className="mt-4 flex flex-col gap-4">
          {keys.map((key) => (
            <li
              key={key.key}
              className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 text-sm"
            >
              <span className="row-span-2 self-start">
                <KeyChip char={key.key} tone={tone} />
              </span>
              <span
                className="h-1 overflow-hidden rounded-full bg-surface-muted"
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
              <span className="min-w-14 text-end font-semibold tabular-nums">{value(key)}</span>
              <span className="col-span-2 truncate text-xs text-fg-muted">{detail(key)}</span>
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
    "flex size-8 items-center justify-center rounded-lg border text-sm font-medium uppercase",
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

"use client";

import type {
  CoachReport,
  KeyAnalytics,
  PracticeMode,
  PracticeProgress,
  TestPoint,
} from "@typinglab/shared";
import { useId, type ReactNode } from "react";

import { smoothPath } from "@/components/charts/smooth-path";
import { Icon, type IconName } from "@/features/analytics/components/icons";
import { errorMessage } from "@/lib/api-client";

import { useCoachReport, useRefreshCoach } from "../api";
import { planDays } from "../lib/plan";

/** What each practice mode looks like in the plan: an icon, or two letters. */
const MODE_GLYPH: Record<PracticeMode, IconName | { text: string }> = {
  "single-key": { text: "fff" },
  "key-combinations": { text: "th" },
  "weak-keys": "keyboard",
  sentences: "doc",
  "mixed-keys": "swap",
  "difficult-words": { text: "ab" },
  punctuation: "quote",
  numbers: { text: "123" },
  capitalization: { text: "Aa" },
  speed: "bolt",
  accuracy: "target",
  "finger-coordination": "hand",
  stamina: "flame",
  daily: "calendar",
};

function Glyph({ mode, className }: { mode: PracticeMode; className?: string }) {
  const glyph = MODE_GLYPH[mode];
  return typeof glyph === "string" ? (
    <Icon name={glyph} className={className ?? "size-4"} />
  ) : (
    <span className="text-[0.8em] leading-none font-semibold">{glyph.text}</span>
  );
}

const NOTICE: Record<NonNullable<CoachReport["notice"]>, string> = {
  "ai-disabled": "This plan comes from the built-in coach.",
  "daily-limit": "You've used today's AI coach requests; the built-in coach wrote this plan.",
  "ai-unavailable": "The AI coach couldn't be reached just now, so the built-in coach answered.",
  "not-enough-data": "Complete a few more tests for a personalised assessment.",
  unchanged: "Nothing has changed since your last AI review: take a test or a drill first.",
};

const HEADLINE: Record<CoachReport["summary"]["trend"]["direction"], string> = {
  improving: "You're on an upward trend!",
  steady: "You're holding steady",
  declining: "Your speed has dipped lately",
  "insufficient-data": "Your coach is getting to know you",
};

const updatedAt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

// --- Small charts ---------------------------------------------------------------------------

/** Values scaled into a w×h box (with a little room at the top and bottom). */
function fit(values: readonly number[], w: number, h: number, pad = 4) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  return values.map((value, index) => ({
    x: index * step,
    y: pad + (1 - (value - min) / span) * (h - pad * 2),
  }));
}

/** Two lines over the same span (both scaled together), the first with an area under it. */
function TrendLines({ main, other }: { main: readonly number[]; other: readonly number[] }) {
  const id = useId().replaceAll(":", "");
  if (main.length < 2) return <div className="h-16" aria-hidden="true" />;
  const all = [...main, ...other];
  const scaled = fit(all, 280, 64);
  const mainPoints = scaled.slice(0, main.length).map((point, index) => ({
    x: (index * 280) / (main.length - 1),
    y: point.y,
  }));
  const otherPoints = scaled.slice(main.length).map((point, index) => ({
    x: (index * 280) / Math.max(1, other.length - 1),
    y: point.y,
  }));
  const line = smoothPath(mainPoints);
  const end = mainPoints.at(-1);
  return (
    <svg viewBox="0 0 280 64" preserveAspectRatio="none" className="h-16 w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`area-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--pc-gold)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--pc-gold)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L280,64L0,64Z`} fill={`url(#area-${id})`} />
      {otherPoints.length > 1 && (
        <path
          d={smoothPath(otherPoints)}
          fill="none"
          stroke="var(--pc-cyan)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <path
        d={line}
        fill="none"
        stroke="var(--pc-gold)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
      {end && <circle cx={end.x - 3} cy={end.y} r="3.5" fill="var(--pc-gold)" />}
    </svg>
  );
}

/** A wave with its average as a dashed line. */
function Wave({
  values,
  color,
  height = 56,
}: {
  values: readonly number[];
  color: string;
  height?: number;
}) {
  const id = useId().replaceAll(":", "");
  if (values.length < 2) return <div style={{ height }} aria-hidden="true" />;
  const points = fit(values, 280, height, 6);
  const line = smoothPath(points);
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const [mid] = fit([...values, average], 280, height, 6).slice(-1);
  return (
    <svg
      viewBox={`0 0 280 ${String(height)}`}
      preserveAspectRatio="none"
      style={{ height }}
      className="w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`wave-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.25" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L280,${String(height)}L0,${String(height)}Z`} fill={`url(#wave-${id})`} />
      {mid && (
        <line
          x1="0"
          x2="280"
          y1={mid.y}
          y2={mid.y}
          stroke={color}
          strokeOpacity="0.45"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Ring({ value }: { value: number }) {
  const radius = 34;
  const length = 2 * Math.PI * radius;
  const share = Math.max(0, Math.min(1, value / 100));
  return (
    <svg viewBox="0 0 88 88" className="size-[5.5rem] shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="44" cy="44" r={radius} fill="none" stroke="var(--pr-line)" strokeWidth="9" />
      <circle
        cx="44"
        cy="44"
        r={radius}
        fill="none"
        stroke="var(--pc-gold)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={length}
        strokeDashoffset={length * (1 - share)}
        className="pc-ring-value"
      />
    </svg>
  );
}

function Bars({ values }: { values: readonly number[] }) {
  if (values.length === 0) return <div className="h-16" aria-hidden="true" />;
  const max = Math.max(...values);
  const min = Math.min(...values) * 0.6;
  return (
    <div className="flex h-16 items-end gap-[3px]" aria-hidden="true">
      {values.map((value, index) => (
        <span
          key={index}
          className="pc-bar"
          style={{ height: `${String(18 + ((value - min) / (max - min || 1)) * 82)}%` }}
        />
      ))}
    </div>
  );
}

function StatCard({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="pr-card pc-stat">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-fg-muted">{label}</span>
        {aside}
      </div>
      {children}
    </div>
  );
}

// --- The plan -------------------------------------------------------------------------------

/**
 * The coach's training plan: the trend and the four verified numbers it rests on, always
 * shown; the focus areas, the day-by-day plan and the exercises open below ("full plan").
 */
export function CoachPlan({
  progress,
  tests,
  pairs,
  keys,
  expanded,
  onToggle,
  onPractise,
  busy,
}: {
  progress: PracticeProgress | undefined;
  /** Recent tests, oldest first (the charts plot the last 20). */
  tests: readonly TestPoint[];
  /** Letter pairs with the lowest accuracy. */
  pairs: readonly KeyAnalytics[];
  keys: readonly KeyAnalytics[];
  expanded: boolean;
  onToggle: () => void;
  onPractise: (mode: PracticeMode) => void;
  busy: boolean;
}) {
  const report = useCoachReport();
  const refresh = useRefreshCoach();
  const bodyId = useId();

  if (report.isPending) {
    return <div className="h-72 animate-pulse rounded-2xl bg-surface-muted" aria-hidden="true" />;
  }
  if (report.isError) {
    return (
      <section className="pr-card p-5">
        <h2 className="pr-title text-xl">Your training plan</h2>
        <p className="mt-2 text-sm text-error">
          Couldn&apos;t load your coach: {errorMessage(report.error)}
        </p>
      </section>
    );
  }

  const { advice, source, summary, ai, notice, generatedAt } = report.data;
  const canAsk = ai.enabled && ai.remainingToday > 0 && summary.tests >= 3;
  const recent = tests.slice(-20);
  const perWeek = summary.trend.wpmPerWeek;
  const consistency = summary.averages.consistency;
  const accuracy = summary.averages.accuracy;
  const days = planDays(advice.plan, generatedAt, progress);
  const reached = Math.max(
    0,
    days.findIndex((day) => day.today),
    ...days.map((day, index) => (day.done ? index : 0)),
  );
  const minutesFor = (mode: PracticeMode) => advice.plan.find((day) => day.mode === mode)?.minutes;
  const [first, ...others] = advice.weaknesses;
  const slowKeys = [...keys]
    .filter((key) => /^[a-z]$/.test(key.key) && key.presses >= 20)
    .sort((a, b) => b.averageLatencyMs - a.averageLatencyMs)
    .slice(0, 3);
  const slips = [
    ...summary.commonSubstitutions.slice(0, 4).map((slip) => `${slip.expected}→${slip.typed}`),
    ...summary.weakCombinations.slice(0, 4),
  ].slice(0, 6);
  // Where accuracy sits between "needs work" (90%) and "safe" (100%).
  const meter = accuracy === null ? null : Math.max(0, Math.min(1, (accuracy - 90) / 10));

  return (
    <section className="pc-root flex flex-col gap-4" aria-labelledby="plan-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 id="plan-heading" className="pr-title text-2xl">
            Your training plan
          </h2>
          <span className="pc-badge">
            <Icon name="bolt" className="size-3.5" />
            {source === "ai" ? "AI Coach" : "Smart Coach"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ai.enabled && (
            <button
              type="button"
              className="pc-ghost"
              disabled={!canAsk || refresh.isPending}
              title={`${String(ai.remainingToday)} of ${String(ai.dailyLimit)} AI reviews left today`}
              onClick={() => {
                refresh.mutate();
              }}
            >
              <Icon name="sparkle" className="size-4" />
              {refresh.isPending ? "Asking…" : "Ask the AI coach"}
            </button>
          )}
          <button
            type="button"
            className="pc-toggle"
            aria-expanded={expanded}
            aria-controls={bodyId}
            onClick={onToggle}
          >
            <Icon name="settings" className="size-4" />
            {expanded ? "Hide full plan" : "View full plan"}
            <Icon name={expanded ? "up" : "down"} className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="pc-banner">
        <span className="pc-banner-icon" aria-hidden="true">
          <Icon name="trophy" className="size-6" />
        </span>
        {/* At least 14rem wide: on a phone the date wraps below instead of squeezing this. */}
        <div className="min-w-0 flex-[1_1_14rem]">
          <p className="font-semibold">{HEADLINE[summary.trend.direction]}</p>
          <p className="line-clamp-2 text-sm text-fg-muted">{advice.encouragement}</p>
          {(notice !== null || refresh.isError) && (
            <p className="mt-1 text-xs text-fg-subtle">
              {refresh.isError ? errorMessage(refresh.error) : notice ? NOTICE[notice] : null}
            </p>
          )}
        </div>
        <span className="ms-auto flex shrink-0 items-center gap-1.5 text-xs text-fg-muted">
          <Icon name="clock" className="size-3.5" />
          Last updated: {updatedAt(generatedAt)}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Average Speed"
          aside={
            perWeek !== null && Math.abs(perWeek) >= 0.1 ? (
              <span className="pc-chip" data-down={perWeek < 0 ? "" : undefined}>
                <Icon name="trend" className="size-3.5" />
                {perWeek > 0 ? "+" : ""}
                {perWeek.toFixed(1)} wpm / week
              </span>
            ) : undefined
          }
        >
          <p className="pc-value">
            {summary.averages.wpm === null ? "–" : Math.round(summary.averages.wpm)}
            <span className="pc-unit">WPM</span>
          </p>
          <TrendLines
            main={recent.map((test) => test.wpm)}
            other={recent.map((test) => test.rawWpm)}
          />
          <p className="text-xs text-fg-muted">
            {summary.trend.direction === "improving"
              ? `Steady improvement over last ${String(recent.length)} tests`
              : summary.trend.direction === "declining"
                ? `Slower over last ${String(recent.length)} tests`
                : `Last ${String(recent.length)} tests`}
          </p>
        </StatCard>

        <StatCard label="Accuracy">
          <div className="flex flex-1 items-center gap-5">
            <Ring value={accuracy ?? 0} />
            <div>
              <p className="pc-value text-(--pc-gold)">
                {accuracy === null ? "–" : `${accuracy.toFixed(1)}%`}
              </p>
              <p className="text-xs text-fg-muted">
                {accuracy === null
                  ? "No tests yet"
                  : accuracy >= 97
                    ? "Excellent precision"
                    : accuracy >= 94
                      ? "Solid precision"
                      : "Room to tighten up"}
              </p>
            </div>
          </div>
        </StatCard>

        <StatCard label="Consistency">
          <p className="pc-value">
            {consistency === null ? "–" : `${String(Math.round(consistency))}%`}
          </p>
          <Wave values={recent.map((test) => test.consistency)} color="var(--pc-cyan)" />
          <p className="text-xs text-fg-muted">
            {consistency === null
              ? "No tests yet"
              : consistency >= 75
                ? "Even pacing"
                : "Steady pacing needed"}
          </p>
        </StatCard>

        <StatCard label="Tests Analysed">
          <p className="pc-value">
            {summary.tests}
            <span className="pc-unit">{summary.tests === 1 ? "test" : "tests"}</span>
          </p>
          <Bars values={recent.map((test) => test.wpm)} />
        </StatCard>
      </div>

      <div
        id={bodyId}
        className="pc-collapse"
        data-open={expanded ? "" : undefined}
        inert={!expanded}
      >
        <div className="min-h-0">
          <div className="grid gap-4 pt-0.5 lg:grid-cols-2">
            {/* Focus areas */}
            <div className="pr-card flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="pr-title text-lg">Focus Areas &amp; Weaknesses</h3>
                {advice.weaknesses.length > 0 && (
                  <span className="pc-pill">
                    {advice.weaknesses.length}{" "}
                    {advice.weaknesses.length === 1 ? "area needs" : "areas need"} practice
                  </span>
                )}
              </div>

              <div className="pc-inner flex flex-col gap-4 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 gap-3">
                    <Icon name="hand" className="mt-0.5 size-5 shrink-0 text-(--pc-gold)" />
                    <div className="min-w-0">
                      <p className="font-medium">{first?.title ?? "Letter pairs"}</p>
                      <p className="line-clamp-2 text-xs text-fg-muted">
                        {first?.detail ?? "The pairs you type least accurately."}
                      </p>
                    </div>
                  </div>
                  {first && <span className="pc-priority">Priority 1</span>}
                </div>

                {meter !== null && (
                  <div className="grid items-center gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-medium">Overall accuracy</p>
                      <p className="text-xs text-fg-muted">
                        Where you sit between needs work and safe, for the letter pairs below.
                      </p>
                    </div>
                    <div>
                      <div className="pc-meter">
                        <span
                          className="pc-meter-mark"
                          style={{ left: `${String(meter * 100)}%` }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between text-[11px]">
                        <span className="text-error">Needs work</span>
                        <span className="text-success">Safe</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid gap-3 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1fr)]">
                  <div className="flex flex-col gap-2">
                    {pairs.length === 0 ? (
                      <p className="text-xs text-fg-muted">
                        Letter pairs show up here after a few more tests.
                      </p>
                    ) : (
                      pairs.slice(0, 5).map((pair) => (
                        <div key={pair.key} className="flex items-center gap-2 text-xs">
                          <span className="w-16 shrink-0 font-mono">
                            {pair.key} ({Math.round(pair.accuracy)}%)
                          </span>
                          <span className="pc-track">
                            <span
                              style={{
                                width: `${String(Math.max(6, pair.accuracy))}%`,
                                backgroundSize: `${String(10000 / Math.max(6, pair.accuracy))}% 100%`,
                              }}
                            />
                          </span>
                        </div>
                      ))
                    )}
                    {slowKeys.length > 0 && (
                      <div className="mt-1">
                        <p className="mb-1.5 text-xs font-medium">Slow keys</p>
                        <div className="flex gap-1.5">
                          {slowKeys.map((key) => (
                            <kbd
                              key={key.key}
                              className="pc-key"
                              title={`${String(Math.round(key.averageLatencyMs))} ms`}
                            >
                              {key.key}
                            </kbd>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pc-inner flex flex-col gap-2 p-3">
                    <div className="flex gap-2">
                      <Icon name="bolt" className="size-4 shrink-0 text-(--pc-gold)" />
                      <div>
                        <p className="text-sm font-medium">Stamina &amp; Rhythm</p>
                        <p className="text-xs text-fg-muted">Typing cadence variability</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <Wave
                          values={recent.map((test) => test.wpm)}
                          color="var(--pc-gold)"
                          height={44}
                        />
                      </div>
                      {consistency !== null && (
                        <p className="text-end">
                          <span className="block text-lg font-semibold text-(--pc-gold)">
                            {Math.round(consistency)}%
                          </span>
                          <span className="text-[10px] text-fg-muted">consistency</span>
                        </p>
                      )}
                    </div>
                    <p className="text-xs text-fg-muted">
                      {consistency !== null && consistency >= 75
                        ? "Your rhythm is even. Keep it while pushing speed."
                        : "Speed varies. Aim for a steady, even rhythm over bursts."}
                    </p>
                  </div>

                  <div className="pc-inner flex flex-col gap-2 p-3">
                    <div className="flex gap-2">
                      <span className="text-sm font-semibold text-(--pc-gold)">ab</span>
                      <div>
                        <p className="text-sm font-medium">Common slips</p>
                        <p className="text-xs text-fg-muted">
                          {slips.length > 0
                            ? `${String(slips.length)} repeated often`
                            : "None stand out yet"}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {slips.map((slip) => (
                        <span key={slip} className="pc-tag">
                          {slip}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {others.length > 0 && (
                <ul className="flex flex-col gap-1.5 text-sm">
                  {others.map((weakness, index) => (
                    <li key={weakness.title + weakness.detail} className="flex gap-2">
                      <span className="pc-rank">{index + 2}</span>
                      <span>
                        <span className="font-medium">{weakness.title}.</span>{" "}
                        <span className="text-fg-muted">{weakness.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* The plan and the exercises */}
            <div className="pr-card flex flex-col gap-5 p-5">
              <h3 className="pr-title text-lg">Your {days.length}-day plan</h3>
              <ol
                className="pc-days"
                style={{
                  ["--pc-reached" as string]: String(
                    days.length > 1 ? reached / (days.length - 1) : 0,
                  ),
                }}
              >
                {days.map((day, index) => (
                  <li
                    key={day.day}
                    className="pc-day"
                    data-reached={index <= reached ? "" : undefined}
                    data-today={day.today ? "" : undefined}
                  >
                    <span className="pc-day-dot">
                      {day.done && !day.today ? (
                        <Icon name="check" className="size-4" />
                      ) : (
                        <Glyph mode={day.mode} />
                      )}
                    </span>
                    <span className="text-xs text-fg-muted">Day {day.day}</span>
                    <span className="line-clamp-2 text-center text-xs font-medium">
                      {day.focus}
                    </span>
                    <span className="pc-minutes">{day.minutes}m</span>
                    <span className="sr-only">
                      {day.done ? "Done" : day.today ? "Today" : "Not yet"}
                    </span>
                  </li>
                ))}
              </ol>

              <div>
                <h3 className="pr-title mb-3 text-lg">Recommended Exercises</h3>
                <ul className="grid gap-3 md:grid-cols-3">
                  {advice.exercises.slice(0, 3).map((exercise) => {
                    const minutes = minutesFor(exercise.mode);
                    return (
                      <li
                        key={exercise.mode + exercise.title}
                        className="pc-inner flex flex-col gap-2 p-3"
                      >
                        <div className="flex gap-2">
                          <span className="mt-0.5 shrink-0 text-(--pc-gold)">
                            <Glyph mode={exercise.mode} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{exercise.title}</p>
                            <p className="line-clamp-3 text-xs text-fg-muted">
                              {exercise.reason}
                              {minutes ? ` (${String(minutes)} min)` : ""}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="pc-start mt-auto"
                          disabled={busy}
                          onClick={() => {
                            onPractise(exercise.mode);
                          }}
                        >
                          Start
                          <Icon name="arrow" className="size-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {advice.recommendations[0] && (
                <p className="pc-tip">
                  <Icon name="sparkle" className="size-4 shrink-0 text-(--pc-gold)" />
                  <span>
                    <span className="font-semibold">Coach tip:</span> {advice.recommendations[0]}
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

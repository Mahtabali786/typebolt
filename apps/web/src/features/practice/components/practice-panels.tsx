"use client";

import {
  PRACTICE_MODE_INFO,
  type KeyPlan,
  type PracticeMode,
  type PracticePriority,
  type PracticeProgress,
  type TimelinePoint,
} from "@typinglab/shared";
import Link from "next/link";
import { useId, type ReactNode } from "react";

import { niceScale } from "@/components/charts/scale";
import { smoothPath } from "@/components/charts/smooth-path";
import { Sparkline } from "@/features/analytics/components/charts";
import type { ChartPoint } from "@/features/analytics/lib/points";
import { Icon, type IconName } from "@/features/analytics/components/icons";
import { cx } from "@/lib/cx";

import { listKeys, modePassRate, PLAN_KEYS_MAX, speedSummary, type PlanStep } from "../lib/plan";

const percent = (share: number) => `${String(Math.round(share * 100))}%`;

function PanelHead({ title, href, action }: { title: string; href?: string; action?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="pr-title text-xl">{title}</h2>
      {href && action && (
        <Link href={href} className="pr-link">
          {action} <Icon name="chevron" className="size-3.5" />
        </Link>
      )}
    </div>
  );
}

// --- Today's training --------------------------------------------------------------------

const KEY_ROWS: { keys: string[]; lead?: string }[] = [
  { keys: Array.from("qwertyuiop") },
  { keys: Array.from("asdfghjkl;") },
  { keys: Array.from("zxcvbnm,."), lead: "⇧" },
];

const keyWord = (one: boolean) => (one ? "key" : "keys");

const PRIORITY: Record<
  PracticePriority,
  { label: string; why: (keys: string, one: boolean, wpm: number) => string }
> = {
  accuracy: {
    label: "Accuracy first",
    why: (keys, one, wpm) =>
      `Mistakes on the ${keys} ${keyWord(one)} cost you most on the way to ${String(wpm)} wpm. Go slowly and get them right.`,
  },
  speed: {
    label: "Speed first",
    why: (keys, one, wpm) =>
      `You hit the ${keys} ${keyWord(one)} accurately, but too slowly for ${String(wpm)} wpm. Push the pace a little.`,
  },
  consistency: {
    label: "Consistency first",
    why: (keys, one, wpm) =>
      `The ${keys} ${keyWord(one)} ${one ? "is" : "are"} close to what ${String(wpm)} wpm needs. Work on an even rhythm in running text.`,
  },
};

function ProgressRing({ share }: { share: number }) {
  return (
    <div className="pr-ring">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="42" className="pr-ring-track" />
        <circle
          cx="50"
          cy="50"
          r="42"
          pathLength={100}
          className="pr-ring-value"
          style={{ strokeDashoffset: 100 - share * 100 }}
        />
      </svg>
      <span className="pr-ring-label tabular-nums">{percent(share)}</span>
    </div>
  );
}

/**
 * The top of the page: what to work on today, the drills in order and the keyboard with the
 * keys in focus. Letters on the keyboard can be clicked to change the focus.
 */
export function TrainingCard({
  keys,
  plan,
  benchmarkWpm,
  steps,
  done,
  busy,
  pending,
  onStart,
  onToggleKey,
  onAgain,
}: {
  keys: readonly string[];
  /** Why these drills; null when no key needs work (or nothing is measured yet). */
  plan: KeyPlan | null;
  benchmarkWpm: number;
  steps: PlanStep[];
  /** Steps (by index) started on this visit. */
  done: ReadonlySet<number>;
  busy: boolean;
  /** The step being started. */
  pending: number | null;
  onStart: (index: number) => void;
  onToggleKey: (key: string) => void;
  /** A new session, planned from the drills just done. */
  onAgain: () => void;
}) {
  const next = steps.findIndex((_, index) => !done.has(index));
  const share = done.size / (steps.length + 1);
  const full = keys.length >= PLAN_KEYS_MAX;
  const items = [
    ...steps.map((step) => ({ title: step.title, minutes: step.minutes })),
    { title: "Quick test", minutes: 1 },
  ];
  return (
    <section aria-labelledby="training-heading" className="pr-card pr-training">
      <div className="flex min-w-0 flex-1 gap-4 sm:gap-5">
        <span className="pr-target" aria-hidden="true">
          <Icon name="target" className="size-8" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-sm font-semibold text-(--pr-accent-text)">Today&apos;s training</p>
          <h2 id="training-heading" className="pr-title text-2xl">
            {keys.length > 0 ? "Strengthen your weakest keys" : "Build a balanced routine"}
          </h2>
          <p className="text-sm text-fg-muted">
            {plan
              ? plan.because.length > 0
                ? PRIORITY[plan.priority].why(
                    listKeys(plan.because),
                    plan.because.length === 1,
                    benchmarkWpm,
                  )
                : `Drills for ${listKeys(keys)}. Get them right first; speed follows.`
              : "Take a test or pick keys on the keyboard to focus on. Meanwhile, start with these."}
          </p>
          {plan && (
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <span className="pr-chip">{PRIORITY[plan.priority].label}</span>
              {plan.adjusted && (
                <span className="text-fg-muted">
                  {plan.adjusted === "up"
                    ? "Harder drills: you passed your last two on these keys."
                    : "Easier drills: your last two on these keys missed their targets."}
                </span>
              )}
            </p>
          )}
          <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <ol className="grid grid-cols-2 gap-x-5 gap-y-3 sm:flex sm:flex-wrap xl:grid xl:grid-cols-2">
              {items.map((item, index) => (
                <li
                  key={item.title}
                  className="pr-step"
                  data-done={done.has(index) ? "" : undefined}
                >
                  <span className="pr-step-number">
                    {done.has(index) ? <Icon name="check" className="size-3" /> : index + 1}
                  </span>
                  <span className="leading-tight">
                    <span className="block text-sm font-medium">{item.title}</span>
                    <span className="text-xs text-fg-muted">({item.minutes} min)</span>
                  </span>
                </li>
              ))}
            </ol>
            {next === -1 ? (
              <div className="flex flex-col items-center gap-2">
                <Link href="/" className="pr-button pr-button-lg">
                  Take a quick test <Icon name="arrow" className="size-4" />
                </Link>
                <button type="button" className="pr-link" onClick={onAgain}>
                  Plan another session
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="pr-button pr-button-lg"
                disabled={busy}
                aria-busy={pending === next}
                onClick={() => {
                  onStart(next);
                }}
              >
                {pending === next
                  ? "Preparing…"
                  : done.size > 0
                    ? "Continue session"
                    : "Start session"}
                <Icon name="arrow" className="size-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="pr-training-side">
        <div
          className="pr-keyboard"
          role="group"
          aria-label="Keys in focus: click a letter to change"
        >
          {KEY_ROWS.map((row, rowIndex) => (
            <div key={rowIndex} className="pr-key-row" data-row={rowIndex}>
              {row.lead && (
                <span className="pr-key" data-muted="" aria-hidden="true">
                  {row.lead}
                </span>
              )}
              {row.keys.map((key) => {
                const letter = /^\p{L}$/u.test(key);
                const on = keys.includes(key);
                return letter ? (
                  <button
                    key={key}
                    type="button"
                    className="pr-key"
                    data-on={on ? "" : undefined}
                    aria-pressed={on}
                    disabled={!on && full}
                    onClick={() => {
                      onToggleKey(key);
                    }}
                  >
                    {key.toUpperCase()}
                  </button>
                ) : (
                  <span key={key} className="pr-key" aria-hidden="true">
                    {key}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <div className="pr-ring-box">
          <ProgressRing share={share} />
          <span className="text-center text-xs text-fg-muted">
            Session
            <br />
            progress
          </span>
        </div>
      </div>
    </section>
  );
}

// --- Stat tiles ---------------------------------------------------------------------------

export function StatTile({
  icon,
  value,
  label,
  children,
}: {
  icon: IconName;
  value: string;
  label: string;
  children?: ReactNode;
}) {
  return (
    <div className="pr-card pr-stat">
      <span className="pr-stat-icon" aria-hidden="true">
        <Icon name={icon} className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="pr-title text-[1.75rem] leading-none tabular-nums">{value}</span>
        <span className="mt-1 text-sm text-fg-muted">{label}</span>
      </div>
      <div className="pr-stat-visual" aria-hidden="true">
        {children}
      </div>
    </div>
  );
}

export function StatSpark({ values }: { values: readonly number[] }) {
  return <Sparkline values={values} className="h-full w-full" />;
}

/** Drills per practice mode, as small bars. */
export function ModeBars({ progress }: { progress: PracticeProgress }) {
  const modes = progress.modes.filter((mode) => mode.sessions > 0).slice(0, 7);
  const top = Math.max(1, ...modes.map((mode) => mode.sessions));
  return (
    <div className="flex h-full items-end gap-1">
      {modes.map((mode) => (
        <span
          key={mode.mode}
          className="pr-mini-bar"
          style={{ height: `${String(Math.max(12, (mode.sessions / top) * 100))}%` }}
        />
      ))}
    </div>
  );
}

// --- Your speed -----------------------------------------------------------------------------

function SpeedArea({ points }: { points: readonly ChartPoint[] }) {
  const id = useId().replaceAll(":", "");
  const values = points.map((point) => point.wpm);
  const scale = niceScale(values, 3);
  const high = Math.max(scale.high, scale.low + scale.step);
  const ticks: number[] = [];
  for (let tick = scale.low; tick <= high + 0.001; tick += scale.step) ticks.push(tick);
  const x = (index: number) => (points.length === 1 ? 50 : (index / (points.length - 1)) * 100);
  const y = (value: number) => 100 - ((value - scale.low) / (high - scale.low)) * 100;
  const line = smoothPath(values.map((value, index) => ({ x: x(index), y: y(value) })));
  const every = Math.max(1, Math.ceil(points.length / 7));
  return (
    <div className="flex h-44 gap-2">
      <div className="relative w-7 shrink-0 text-end text-[11px] text-fg-muted tabular-nums">
        {ticks.map((tick) => (
          <span
            key={tick}
            className="absolute right-0 -translate-y-1/2"
            style={{ top: `${String(y(tick))}%` }}
          >
            {Math.round(tick)}
          </span>
        ))}
      </div>
      <div className="pr-speed-plot relative flex-1">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--tl-accent)" stopOpacity="0.3" />
              <stop offset="1" stopColor="var(--tl-accent)" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {ticks.map((tick) => (
            <line key={tick} x1="0" x2="100" y1={y(tick)} y2={y(tick)} className="pr-grid-line" />
          ))}
          <path d={`${line}L100,100L0,100Z`} fill={`url(#${id})`} />
          <path d={line} className="pr-speed-line" />
        </svg>
        {points.map((point, index) =>
          index % every === 0 || index === points.length - 1 ? (
            <span
              key={point.key}
              className="pr-speed-dot"
              style={{ left: `${String(x(index))}%`, top: `${String(y(point.wpm))}%` }}
              title={`${point.label}: ${String(Math.round(point.wpm))} wpm`}
            />
          ) : null,
        )}
      </div>
    </div>
  );
}

export function SpeedPanel({
  timeline,
  points,
  loading,
  signedIn,
}: {
  timeline: readonly TimelinePoint[];
  /** What the chart plots: daily averages, or every test when there are few days. */
  points: readonly ChartPoint[];
  loading: boolean;
  signedIn: boolean;
}) {
  const summary = speedSummary(timeline);
  return (
    <section className="pr-card p-5" aria-labelledby="speed-heading">
      <div id="speed-heading">
        <PanelHead
          title="Your speed"
          {...(signedIn && { href: "/analytics", action: "View analytics" })}
        />
      </div>
      {loading ? (
        <div className="h-44 animate-pulse rounded-lg bg-surface-muted" aria-hidden="true" />
      ) : timeline.length === 0 ? (
        <p className="py-8 text-center text-sm text-fg-muted">
          Take a few tests to see your speed over time.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <SpeedArea points={points} />
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 self-center sm:border-s sm:border-(--pr-line) sm:ps-6">
            <div>
              <dt className="text-xs text-fg-muted">Latest</dt>
              <dd className="pr-title text-2xl tabular-nums">
                {summary.latest === null ? "–" : Math.round(summary.latest)}{" "}
                <span className="text-sm">WPM</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">Average</dt>
              <dd className="pr-title text-2xl tabular-nums">
                {summary.average === null ? "–" : Math.round(summary.average)}{" "}
                <span className="text-sm">WPM</span>
              </dd>
            </div>
            <div className="col-start-2">
              <dt className="text-xs text-fg-muted">Trend</dt>
              <dd
                className={cx(
                  "flex items-center gap-1 text-lg font-semibold tabular-nums",
                  summary.trend !== null && summary.trend < 0 ? "text-error" : "text-success",
                )}
              >
                {summary.trend === null ? (
                  "–"
                ) : (
                  <>
                    <Icon name={summary.trend < 0 ? "down" : "up"} className="size-4" />
                    {summary.trend > 0 ? "+" : ""}
                    {Math.round(summary.trend * 100)}%
                  </>
                )}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}

// --- Practice paths -------------------------------------------------------------------------

const PATHS: {
  mode: PracticeMode;
  title: string;
  summary: string;
  glyph: IconName | { text: string };
}[] = [
  {
    mode: "difficult-words",
    title: "Difficult Words",
    summary: "Build word fluency",
    glyph: "doc",
  },
  { mode: "punctuation", title: "Punctuation", summary: "Type with confidence", glyph: "quote" },
  { mode: "numbers", title: "Numbers", summary: "Type numbers quickly", glyph: { text: "123" } },
  {
    mode: "capitalization",
    title: "Capitalisation",
    summary: "Use capitals correctly",
    glyph: { text: "Aa" },
  },
  {
    mode: "finger-coordination",
    title: "Finger Coordination",
    summary: "Smooth out letter pairs",
    glyph: "hand",
  },
  { mode: "stamina", title: "Stamina", summary: "Hold your pace for longer", glyph: "flame" },
];

/** Every drill that is built around chosen keys, from one key alone to running text. */
const KEY_DRILLS: { mode: PracticeMode; title: string; glyph: IconName | { text: string } }[] = [
  { mode: "single-key", title: "Single key", glyph: { text: "fff" } },
  { mode: "key-combinations", title: "Key combinations", glyph: { text: "th" } },
  { mode: "weak-keys", title: "Words", glyph: "keyboard" },
  { mode: "sentences", title: "Sentences", glyph: "doc" },
  { mode: "mixed-keys", title: "Mixed keys", glyph: "swap" },
  { mode: "accuracy", title: "Accuracy", glyph: "target" },
  { mode: "speed", title: "Speed", glyph: "bolt" },
  { mode: "daily", title: "Daily exercise", glyph: "calendar" },
];

export function KeyDrills({
  keys,
  progress,
  levelOf,
  busy,
  pending,
  onPractise,
}: {
  /** The keys the drills are built around (empty: the drill picks its own). */
  keys: readonly string[];
  progress: PracticeProgress | undefined;
  levelOf: (mode: PracticeMode) => number;
  busy: boolean;
  pending: PracticeMode | null;
  onPractise: (mode: PracticeMode) => void;
}) {
  return (
    <section aria-labelledby="drills-heading" className="flex flex-col gap-3">
      <div>
        <h2 id="drills-heading" className="pr-title text-xl">
          {keys.length > 0 ? `Drills for ${listKeys(keys)}` : "Key drills"}
        </h2>
        <p className="mt-1 text-sm text-fg-muted">
          Written fresh each time around the keys in focus. Two passes in a row move a drill up a
          level.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {KEY_DRILLS.map((drill) => {
          const { sessions, rate } = modePassRate(progress, drill.mode);
          return (
            <li key={drill.mode} className="pr-card pr-drill">
              <div className="flex items-center gap-3">
                <span className="pr-path-icon" aria-hidden="true">
                  {typeof drill.glyph === "string" ? (
                    <Icon name={drill.glyph} className="size-5" />
                  ) : (
                    <span className="text-sm">{drill.glyph.text}</span>
                  )}
                </span>
                <div className="min-w-0">
                  <h3 className="pr-title text-base leading-tight">{drill.title}</h3>
                  <p className="text-xs text-fg-muted">
                    Level {levelOf(drill.mode)}
                    {sessions > 0 && ` · ${percent(rate)} passed`}
                  </p>
                </div>
              </div>
              <p className="flex-1 text-xs text-fg-muted">
                {PRACTICE_MODE_INFO[drill.mode].description}
              </p>
              <button
                type="button"
                className="pr-button pr-button-sm self-start"
                disabled={busy}
                aria-label={`Start ${drill.title}`}
                onClick={() => {
                  onPractise(drill.mode);
                }}
              >
                {pending === drill.mode ? "Preparing…" : "Start"}
                <Icon name="chevron" className="size-3.5" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function PracticePaths({
  progress,
  levelOf,
  busy,
  pending,
  onPractise,
}: {
  progress: PracticeProgress | undefined;
  levelOf: (mode: PracticeMode) => number;
  busy: boolean;
  /** The mode being started. */
  pending: PracticeMode | null;
  onPractise: (mode: PracticeMode) => void;
}) {
  return (
    <section aria-labelledby="paths-heading" className="flex flex-col gap-3">
      <h2 id="paths-heading" className="pr-title text-xl">
        More practice
      </h2>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {PATHS.map((path) => {
          const { rate, sessions } = modePassRate(progress, path.mode);
          return (
            <li key={path.mode} className="pr-card pr-path">
              <span className="pr-path-icon" aria-hidden="true">
                {typeof path.glyph === "string" ? (
                  <Icon name={path.glyph} className="size-5" />
                ) : (
                  path.glyph.text
                )}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <h3 className="pr-title text-base leading-tight">{path.title}</h3>
                <p className="truncate text-xs text-fg-muted">{path.summary}</p>
                <div
                  className="mt-2 flex items-center gap-3"
                  title={`Level ${String(levelOf(path.mode))} · ${String(sessions)} drills, ${percent(rate)} passed`}
                >
                  <span
                    className="pr-bar pr-bar-thin flex-1"
                    role="meter"
                    aria-label={`${path.title}: drills passed`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(rate * 100)}
                  >
                    <span style={{ width: percent(rate) }} />
                  </span>
                  <span className="w-9 text-end text-[11px] font-medium tabular-nums">
                    {percent(rate)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="pr-button pr-button-sm self-start"
                disabled={busy}
                onClick={() => {
                  onPractise(path.mode);
                }}
              >
                {pending === path.mode ? "Preparing…" : sessions > 0 ? "Continue" : "Start"}
                <Icon name="chevron" className="size-3.5" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

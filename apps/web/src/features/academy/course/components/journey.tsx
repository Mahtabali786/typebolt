"use client";

import {
  COURSE_LESSONS,
  COURSE_LEVELS,
  COURSE_SLUG,
  courseMilestones,
  improvement,
  type CourseLesson,
  type CourseLevel,
} from "@typinglab/shared";
import Link from "next/link";
import { useRef } from "react";

import { Spinner } from "@/components/ui/spinner";
import { useProgression } from "@/features/achievements/api";
import { Icon, type IconName } from "@/features/analytics/components/icons";

import {
  difficultyOf,
  formatMinutes,
  lessonMinutes,
  lessonState,
  minutesRemaining,
  nextLesson,
  pairs,
  practiceStreak,
  stageProgress,
  twoDigits,
  type LessonState,
} from "../lib/journey";
import { useCourseProgress, type CourseProgress } from "../lib/use-course-progress";
import { MiniKeyboard } from "./mini-keyboard";
import { PathCurve } from "./path-curve";
import { Reveal, useCountUp, useInView } from "./reveal";

const STATE_LABEL: Record<LessonState, string> = {
  completed: "Completed",
  current: "In progress",
  open: "Open",
  locked: "Locked",
};

/** Each lesson's number on the whole path: 01, 02 … */
const NUMBER = new Map(COURSE_LESSONS.map((lesson, index) => [lesson.slug, index + 1]));

const lessonHref = (lesson: CourseLesson) => `/academy/${COURSE_SLUG}/${lesson.slug}`;

function lessonIcon(lesson: CourseLesson, state: LessonState): IconName {
  if (state === "completed") return "check";
  if (state === "locked") return "lock";
  if (lesson.checkpoint) return "target";
  if (/hand|finger/i.test(lesson.title)) return "hand";
  if (lesson.topic === "concept") return "book";
  return lesson.topic === "skill" ? "bolt" : "keyboard";
}

// --- Hero -------------------------------------------------------------------------------

function ProgressRing({ share, shown }: { share: number; shown: boolean }) {
  const percent = useCountUp(Math.round(share * 100), shown);
  return (
    <div className="aj-ring">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="42" className="aj-ring-track" />
        <circle
          cx="50"
          cy="50"
          r="42"
          pathLength={100}
          className="aj-ring-value"
          style={{ strokeDashoffset: shown ? 100 - share * 100 : 100 }}
        />
      </svg>
      <span className="aj-ring-label">
        <span className="aj-ring-percent tabular-nums">{Math.round(percent)}%</span>
        <span className="aj-ring-caption">
          Overall
          <br />
          progress
        </span>
      </span>
    </div>
  );
}

function StatValue({
  value,
  suffix = "",
  shown,
}: {
  value: number | null;
  suffix?: string;
  shown: boolean;
}) {
  const counted = useCountUp(value ?? 0, shown);
  return (
    <span className="aj-stat-value tabular-nums">
      {value === null ? "–" : `${String(Math.round(counted))}${suffix}`}
    </span>
  );
}

function ProgressCard({ progress, streak }: { progress: CourseProgress; streak: number }) {
  const [ref, shown] = useInView<HTMLDivElement>(0.3);
  const share = progress.completed.size / COURSE_LESSONS.length;
  const stagesDone = COURSE_LEVELS.filter(
    (level) => stageProgress(level, progress.completed).share === 1,
  ).length;
  const current = COURSE_LEVELS.find((level) => level.level === progress.level);
  const left = current
    ? current.lessons.filter((lesson) => !progress.completed.has(lesson.slug)).length
    : 0;
  const nextStage = current
    ? COURSE_LEVELS.find((level) => level.level === current.level + 1)
    : undefined;
  const change = improvement(progress.runs);
  const wpm = change.latestWpm ?? change.bestWpm;
  const accuracy = change.latestAccuracy ?? change.firstAccuracy;
  const remaining = minutesRemaining(progress.completed);

  return (
    <div ref={ref} className="aj-card aj-progress-card">
      <div className="flex items-center gap-4">
        <ProgressRing share={share} shown={shown} />
        <dl className="flex min-w-0 flex-col gap-1 text-xs leading-snug">
          <dt className="text-sm font-semibold text-fg">Overall Progress</dt>
          <dd className="text-fg-muted">
            {stagesDone} / {COURSE_LEVELS.length} Stages Completed
          </dd>
          <dd className="text-fg-muted">
            {remaining === 0
              ? "Every lesson completed"
              : `Estimated time remaining: ${formatMinutes(remaining)}`}
          </dd>
          {current && (
            <dd className="mt-1">
              <span className="block font-semibold text-(--aj-glow-strong)">
                Current: Stage {current.level}
              </span>
              <span className="block text-fg-muted">{current.title}</span>
            </dd>
          )}
          {left > 0 && (
            <dd className="mt-1">
              <span className="block font-semibold text-fg">Next Milestone:</span>
              <span className="block text-fg-muted">
                {nextStage ? nextStage.title : "Graduation"} · {left}{" "}
                {left === 1 ? "Lesson" : "Lessons"} Away
              </span>
            </dd>
          )}
        </dl>
      </div>
      <div className="mt-4 grid grid-cols-3 divide-x divide-(--aj-line) border-t border-(--aj-line) pt-3">
        <div className="flex flex-col pe-3">
          <span className="text-[11px] text-fg-muted">WPM</span>
          <StatValue value={wpm === null ? null : Math.round(wpm)} shown={shown} />
        </div>
        <div className="flex flex-col px-3">
          <span className="text-[11px] text-fg-muted">Accuracy</span>
          <StatValue
            value={accuracy === null ? null : Math.round(accuracy)}
            suffix="%"
            shown={shown}
          />
        </div>
        <div className="flex flex-col ps-3">
          <span className="text-[11px] text-fg-muted">{streak}-day streak</span>
          <StatValue value={streak} shown={shown} />
        </div>
      </div>
    </div>
  );
}

function Hero({ progress, streak }: { progress: CourseProgress; streak: number }) {
  const next = nextLesson(progress.completed);
  const level = next ? COURSE_LEVELS.find((item) => item.level === next.level) : undefined;
  const started = progress.completed.size > 0;
  return (
    <section aria-labelledby="academy-heading" className="aj-hero">
      <div className="aj-inner grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_19.5rem]">
        <Reveal className="flex flex-col items-start gap-3">
          <span className="aj-eyebrow">Typing Academy · Complete Curriculum</span>
          <h1
            id="academy-heading"
            className="text-[1.9rem] leading-tight font-bold tracking-tight text-balance sm:text-[2.15rem]"
          >
            Your Journey to Typing Mastery.
          </h1>
          <p className="max-w-lg text-sm text-fg-muted sm:text-base">
            A continuous, structured learning pathway engineered to take you from foundational
            muscle memory to effortless typing mastery.
          </p>
          {level && next && (
            <span className="aj-chip">
              Stage {twoDigits(level.level)} — {next.title}
            </span>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
            {next ? (
              <Link href={lessonHref(next)} className="aj-cta">
                {started ? "Continue Learning" : "Start Learning"}
                <Icon name="arrow" className="size-4" />
              </Link>
            ) : (
              <span className="aj-cta" aria-disabled="true">
                <Icon name="cap" className="size-4" /> Course complete
              </span>
            )}
          </div>
          {!progress.signedIn && !progress.loading && (
            <p className="text-xs text-fg-muted">
              <Link href="/login?next=/academy" className="text-(--aj-glow-strong) hover:underline">
                Sign in
              </Link>{" "}
              to keep your progress in your account. As a guest it&apos;s saved on this device.
            </p>
          )}
        </Reveal>
        <Reveal from="scale" delay={150}>
          <ProgressCard progress={progress} streak={streak} />
        </Reveal>
      </div>
    </section>
  );
}

// --- The path ---------------------------------------------------------------------------

function LessonCard({ lesson, state }: { lesson: CourseLesson; state: LessonState }) {
  const number = twoDigits(NUMBER.get(lesson.slug) ?? 0);
  const body = (
    <>
      <div className="flex items-start gap-3">
        <span className="aj-lesson-icon">
          <Icon name={lessonIcon(lesson, state)} className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="text-[0.9375rem] leading-snug font-semibold text-fg">
            {number}. {lesson.title}
          </h3>
          <p className="truncate text-xs text-fg-muted">{lesson.summary}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-1 text-[11px] text-fg-muted">
            <Icon name="clock" className="size-3" />
            {lessonMinutes(lesson)} min • {difficultyOf(lesson.level)} •{" "}
            <span className="aj-state">{STATE_LABEL[state]}</span>
          </p>
        </div>
        <MiniKeyboard lesson={lesson} />
      </div>
      {state === "current" && (
        <span className="aj-cta aj-cta-block">
          Continue Lesson <Icon name="arrow" className="size-3.5" />
        </span>
      )}
    </>
  );
  return state === "locked" ? (
    <div className="aj-lesson" data-state={state} aria-disabled="true">
      {body}
    </div>
  ) : (
    <Link href={lessonHref(lesson)} className="aj-lesson" data-state={state}>
      {body}
    </Link>
  );
}

/**
 * The middle of a path row: the lesson node, on the left or right of centre so the line
 * (drawn over the whole path by PathCurve) winds from side to side.
 */
function Spine({
  side,
  lit,
  current,
  locked,
  right,
  rightLit,
}: {
  side: "left" | "right";
  lit: boolean;
  current: boolean;
  /** The first row still locked: its node shows a padlock. */
  locked: boolean;
  right: boolean;
  rightLit: boolean;
}) {
  return (
    <div
      className="aj-spine"
      data-lit={lit ? "" : undefined}
      data-right={right ? "" : undefined}
      data-right-lit={right && rightLit ? "" : undefined}
      aria-hidden="true"
    >
      <span
        className="aj-node"
        data-side={side}
        data-lit={lit ? "" : undefined}
        data-current={current ? "" : undefined}
        data-locked={locked ? "" : undefined}
      >
        {locked && <Icon name="lock" className="size-2.5" />}
      </span>
    </div>
  );
}

function Stage({
  level,
  rowStart,
  progress,
  next,
  lockedRow,
}: {
  level: CourseLevel;
  /** How many path rows come before this stage (the nodes alternate sides along the path). */
  rowStart: number;
  progress: CourseProgress;
  next: string | null;
  lockedRow: string | null;
}) {
  const stats = stageProgress(level, progress.completed);
  const states = new Map(
    level.lessons.map((lesson) => [lesson.slug, lessonState(lesson, progress.statuses, next)]),
  );
  const reached = level.lessons.some((lesson) => states.get(lesson.slug) !== "locked");
  const isCurrent = level.lessons.some((lesson) => states.get(lesson.slug) === "current");
  return (
    <section
      aria-labelledby={`stage-${level.slug}`}
      className="aj-stage"
      data-reached={reached ? "" : undefined}
      data-current={isCurrent ? "" : undefined}
    >
      <Reveal className="aj-stage-head">
        <span className="aj-stage-line" data-lit={reached ? "" : undefined} aria-hidden="true" />
        <div className="aj-stage-copy">
          <h2 id={`stage-${level.slug}`} className="aj-stage-title">
            Stage {twoDigits(level.level)} — {level.title}
          </h2>
          <p className="mt-1 text-[11px] text-fg-muted tabular-nums">
            {Math.round(stats.share * 100)}% Complete · {stats.total} Lessons ·{" "}
            {formatMinutes(stats.minutes)}
          </p>
          <p className="mt-0.5 max-w-md text-[11px] text-fg-muted">{level.summary}</p>
        </div>
      </Reveal>
      <ol className="aj-rows">
        {pairs(level.lessons).map(([left, right], index) => {
          const leftState = states.get(left.slug) ?? "locked";
          const rightState = right ? (states.get(right.slug) ?? "locked") : "locked";
          return (
            <li key={left.slug} className="contents">
              <Reveal from="row" className="aj-row">
                <div className="aj-side aj-side-left">
                  <LessonCard lesson={left} state={leftState} />
                </div>
                <Spine
                  side={(rowStart + index) % 2 === 0 ? "left" : "right"}
                  lit={leftState !== "locked"}
                  current={leftState === "current" || rightState === "current"}
                  locked={left.slug === lockedRow}
                  right={Boolean(right)}
                  rightLit={rightState !== "locked"}
                />
                <div className="aj-side aj-side-right">
                  {right && <LessonCard lesson={right} state={rightState} />}
                </div>
              </Reveal>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Graduation({ progress }: { progress: CourseProgress }) {
  const milestones = courseMilestones(progress.completed, progress.runs);
  const share = progress.completed.size / COURSE_LESSONS.length;
  const done = share === 1;
  const mastered = milestones.filter((milestone) => milestone.achieved).length;
  return (
    <Reveal from="scale" className="aj-final">
      <span className="aj-stage-line" data-lit={done ? "" : undefined} aria-hidden="true" />
      <div className="aj-card aj-final-card" data-done={done ? "" : undefined}>
        <h2 className="aj-stage-title">Final Mastery Assessment &amp; Graduation</h2>
        <p className="text-xs text-fg-muted">Completion Progress · Skills Mastered preview</p>
        <div className="grid w-full gap-5 text-start sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <div className="flex flex-col gap-2">
            <span className="flex items-baseline justify-between text-xs text-fg-muted">
              Completion
              <span className="text-lg font-bold text-(--aj-glow-strong) tabular-nums">
                {Math.round(share * 100)}%
              </span>
            </span>
            <span className="aj-final-meter" aria-hidden="true">
              <span style={{ width: `${String(share * 100)}%` }} />
            </span>
            <span className="text-[11px] text-fg-muted">
              {done
                ? "Every stage complete: you've graduated."
                : `${String(COURSE_LESSONS.length - progress.completed.size)} lessons left to graduate.`}
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs text-fg-muted">
              Skills mastered · {mastered} / {milestones.length}
            </span>
            <ul className="flex flex-wrap gap-1.5" aria-label="Skills mastered">
              {milestones.map((milestone) => (
                <li
                  key={milestone.id}
                  className="aj-skill"
                  data-done={milestone.achieved ? "" : undefined}
                  title={milestone.description}
                >
                  <Icon name={milestone.achieved ? "check" : "lock"} className="size-3" />
                  {milestone.title}
                  <span className="sr-only">
                    {milestone.achieved ? " (reached)" : " (not yet)"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

/** The first row on the path whose first lesson is still locked (its node shows a padlock). */
function firstLockedRow(progress: CourseProgress, next: string | null): string | null {
  for (const level of COURSE_LEVELS) {
    for (const [left] of pairs(level.lessons)) {
      if (lessonState(left, progress.statuses, next) === "locked") return left.slug;
    }
  }
  return null;
}

/** The academy home: the hero, then every stage of the touch-typing course as one path. */
export function AcademyJourney() {
  const progress = useCourseProgress();
  const progression = useProgression();
  const pathRef = useRef<HTMLDivElement>(null);
  const streak = progression.data?.streakDays ?? practiceStreak(progress.runs);
  const next = nextLesson(progress.completed)?.slug ?? null;
  const lockedRow = firstLockedRow(progress, next);
  const rowStarts = COURSE_LEVELS.map((_, index) =>
    COURSE_LEVELS.slice(0, index).reduce((sum, level) => sum + pairs(level.lessons).length, 0),
  );

  return (
    <div className="flex flex-col">
      <Hero progress={progress} streak={streak} />
      {progress.loading ? (
        <p
          className="flex items-center justify-center gap-2 py-16 text-fg-muted"
          aria-live="polite"
        >
          <Spinner /> Loading your path…
        </p>
      ) : (
        <div ref={pathRef} className="aj-path aj-inner">
          <PathCurve
            containerRef={pathRef}
            version={`${String(progress.completed.size)}-${next ?? "done"}`}
          />
          {COURSE_LEVELS.map((level, index) => (
            <Stage
              key={level.slug}
              level={level}
              rowStart={rowStarts[index] ?? 0}
              progress={progress}
              next={next}
              lockedRow={lockedRow}
            />
          ))}
          <Graduation progress={progress} />
        </div>
      )}
    </div>
  );
}

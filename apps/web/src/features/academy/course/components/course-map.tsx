"use client";

import {
  COURSE_DESCRIPTION,
  COURSE_LESSONS,
  COURSE_LEVELS,
  COURSE_SLUG,
  COURSE_TITLE,
  courseLesson,
  courseMilestones,
  fingerLabel,
  fingerScores,
  improvement,
  keyLabel,
  weakKeys,
  type CourseLesson,
  type CourseLevel,
  type LessonStatus,
} from "@typinglab/shared";
import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { FINGER_TINT } from "@/features/typing/components/grid-board";
import {
  ChartCard,
  SpeedTrendChart,
  StatTile,
} from "@/features/practice/components/practice-charts";
import { cx } from "@/lib/cx";

import { runsByDay, signed } from "../lib/history";
import { useCourseProgress, type CourseProgress } from "../lib/use-course-progress";

type CardState = "completed" | "current" | "open" | "locked";

function lessonState(
  lesson: CourseLesson,
  progress: CourseProgress,
  next: string | null,
): CardState {
  const status: LessonStatus = progress.statuses.get(lesson.slug) ?? "LOCKED";
  if (status === "COMPLETED") return "completed";
  if (status === "LOCKED") return "locked";
  return lesson.slug === next ? "current" : "open";
}

function levelState(level: CourseLevel, progress: CourseProgress): CardState {
  const done = level.lessons.filter((lesson) => progress.completed.has(lesson.slug)).length;
  if (done === level.lessons.length) return "completed";
  if (level.level === progress.level) return "current";
  return level.level < progress.level ? "open" : "locked";
}

/** The lesson to continue with: the first one not completed. */
function nextLesson(progress: CourseProgress): CourseLesson | undefined {
  return COURSE_LESSONS.find((lesson) => !progress.completed.has(lesson.slug));
}

const STATE_BADGE: Record<CardState, { label: string; className: string }> = {
  completed: { label: "✓ Done", className: "bg-success/12 text-success" },
  current: { label: "Up next", className: "bg-accent text-accent-fg" },
  open: { label: "Open", className: "bg-accent-soft text-accent" },
  locked: { label: "🔒 Locked", className: "bg-surface-muted text-fg-subtle" },
};

function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-surface-muted"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
    >
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-500"
        style={{ width: `${String(Math.round(value * 100))}%` }}
      />
    </div>
  );
}

/** One lesson as a card: number, title, keys, state. Locked lessons aren't links. */
function LessonCard({
  lesson,
  number,
  state,
}: {
  lesson: CourseLesson;
  number: string;
  state: CardState;
}) {
  const badge = STATE_BADGE[state];
  const keys = Array.from(new Set(Array.from(lesson.newKeys.replace(/\s/g, ""))));
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs text-fg-muted tabular-nums">{number}</span>
        <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-medium", badge.className)}>
          {badge.label}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">
          {lesson.title}
          {lesson.checkpoint && (
            <span className="ms-2 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-normal text-fg-muted">
              Checkpoint
            </span>
          )}
        </h3>
        <p className="text-sm text-fg-muted">{lesson.summary}</p>
      </div>
      {keys.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-1" aria-label="New keys">
          {keys.map((key) => (
            <kbd
              key={key}
              className="min-w-6 rounded border border-border bg-bg px-1.5 text-center text-xs uppercase"
            >
              {keyLabel(key)}
            </kbd>
          ))}
        </div>
      )}
    </>
  );
  const className = cx(
    "flex h-full flex-col gap-3 rounded-(--radius-card) border bg-surface p-4 transition-colors",
    state === "current" && "border-accent ring-2 ring-accent/25",
    state === "completed" && "border-success/35",
    state === "open" && "border-border",
    state === "locked" && "border-border opacity-60",
  );
  return state === "locked" ? (
    <div className={className} aria-disabled="true">
      {body}
    </div>
  ) : (
    <Link
      href={`/academy/${COURSE_SLUG}/${lesson.slug}`}
      className={cx(className, "hover:border-accent/60")}
    >
      {body}
    </Link>
  );
}

/** The six levels as cards (the academy home). */
export function LevelCards({ progress }: { progress: CourseProgress }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {COURSE_LEVELS.map((level) => {
        const state = levelState(level, progress);
        const done = level.lessons.filter((lesson) => progress.completed.has(lesson.slug)).length;
        const first =
          level.lessons.find((lesson) => !progress.completed.has(lesson.slug)) ?? level.lessons[0];
        const badge = STATE_BADGE[state];
        const content = (
          <>
            <div className="flex items-center justify-between gap-2">
              <span
                className={cx(
                  "flex size-9 items-center justify-center rounded-full text-sm font-bold",
                  state === "completed"
                    ? "bg-success text-white"
                    : state === "current"
                      ? "bg-accent text-accent-fg"
                      : "bg-surface-muted text-fg-muted",
                )}
              >
                {state === "completed" ? "✓" : level.level}
              </span>
              <span
                className={cx("rounded-full px-2 py-0.5 text-[11px] font-medium", badge.className)}
              >
                {badge.label}
              </span>
            </div>
            <div>
              <h3 className="font-semibold">{level.title}</h3>
              <p className="text-sm text-fg-muted">{level.summary}</p>
            </div>
            <div className="mt-auto flex flex-col gap-1.5">
              <Meter value={done / level.lessons.length} label={`${level.title} progress`} />
              <span className="text-xs text-fg-muted tabular-nums">
                {done}/{level.lessons.length} lessons
              </span>
            </div>
          </>
        );
        const className = cx(
          "flex h-full flex-col gap-3 rounded-(--radius-card) border bg-surface p-4",
          state === "current" ? "border-accent ring-2 ring-accent/25" : "border-border",
          state === "locked" && "opacity-60",
        );
        return (
          <li key={level.slug}>
            {state === "locked" || !first ? (
              <div className={className}>{content}</div>
            ) : (
              <Link
                href={`/academy/${COURSE_SLUG}/${first.slug}`}
                className={cx(className, "transition-colors hover:border-accent/60")}
              >
                {content}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Lessons done, speed and accuracy, keys and fingers to work on, history, milestones. */
export function CourseProgressPanel({ progress }: { progress: CourseProgress }) {
  const change = improvement(progress.runs);
  const weak = weakKeys(progress.keys, 6);
  const fingers = fingerScores(progress.keys).filter((score) => score.presses >= 20);
  const worstFinger = fingers[0] && fingers[0].rate > 0 ? fingers[0] : null;
  const milestones = courseMilestones(progress.completed, progress.runs);
  const total = COURSE_LESSONS.length;
  const latestAccuracy = change.latestAccuracy ?? change.firstAccuracy;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Lessons completed"
          value={`${String(progress.completed.size)}/${String(total)}`}
          meter={progress.completed.size / total}
        />
        <StatTile label="Current level" value={`Level ${String(progress.level)}`} />
        <StatTile
          label="Best speed"
          value={change.bestWpm === null ? "–" : `${String(Math.round(change.bestWpm))} wpm`}
          delta={
            change.firstWpm !== null && change.latestWpm !== null
              ? {
                  text: `${signed(change.latestWpm - change.firstWpm)} since you started`,
                  good: change.latestWpm >= change.firstWpm,
                }
              : undefined
          }
        />
        <StatTile
          label="Recent accuracy"
          value={latestAccuracy === null ? "–" : `${latestAccuracy.toFixed(1)}%`}
          delta={
            change.firstAccuracy !== null && change.latestAccuracy !== null
              ? {
                  text: `${signed(change.latestAccuracy - change.firstAccuracy, 1)} pts`,
                  good: change.latestAccuracy >= change.firstAccuracy,
                }
              : undefined
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <ChartCard title="Speed over time" subtitle="Average speed of your lesson practice per day">
          <SpeedTrendChart points={runsByDay(progress.runs)} />
        </ChartCard>
        <ChartCard
          title="Keys to work on"
          subtitle="The keys and fingers you miss most, from practice and guided steps"
        >
          {weak.length === 0 ? (
            <p className="py-6 text-center text-sm text-fg-muted">
              Nothing stands out yet. Weak keys show up here after a few exercises.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <ul className="flex flex-col gap-2">
                {weak.map((key) => (
                  <li key={key.key} className="flex items-center gap-3 text-sm">
                    <kbd
                      className="flex size-8 items-center justify-center rounded-md font-semibold uppercase"
                      style={{
                        background: key.finger ? FINGER_TINT[key.finger] : undefined,
                        color: "#2c2c2a",
                      }}
                    >
                      {keyLabel(key.key)}
                    </kbd>
                    <span className="min-w-0 flex-1">
                      <span className="block">{key.finger ? fingerLabel(key.finger) : "–"}</span>
                      <span className="text-xs text-fg-muted">
                        {key.errors} missed of {key.presses}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-error tabular-nums">
                      {Math.round(key.rate * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
              {worstFinger && (
                <p className="text-sm text-fg-muted">
                  Your{" "}
                  <span className="font-medium text-fg">{fingerLabel(worstFinger.finger)}</span>{" "}
                  slips most ({Math.round(worstFinger.rate * 100)}% of its keys).
                </p>
              )}
              <ButtonLink
                href={`/practice?keys=${weak
                  .map((key) => key.key)
                  .filter((key) => /^[a-z]$/.test(key))
                  .join("")}`}
                variant="secondary"
                className="self-start"
              >
                Practise these keys
              </ButtonLink>
            </div>
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Milestones" subtitle="Reached along the way">
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {milestones.map((milestone) => (
              <li
                key={milestone.id}
                className={cx(
                  "flex items-start gap-3 rounded-lg border p-3",
                  milestone.achieved
                    ? "border-success/40 bg-success/5"
                    : "border-border opacity-70",
                )}
              >
                <span aria-hidden="true">{milestone.achieved ? "🏅" : "○"}</span>
                <span>
                  <span className="block text-sm font-medium">{milestone.title}</span>
                  <span className="text-xs text-fg-muted">{milestone.description}</span>
                  <span className="sr-only">{milestone.achieved ? "Achieved" : "Not yet"}</span>
                </span>
              </li>
            ))}
          </ul>
        </ChartCard>
        <ChartCard title="Practice history" subtitle="Your latest exercises">
          {progress.runs.length === 0 ? (
            <p className="py-6 text-center text-sm text-fg-muted">No practice yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border text-sm">
              {progress.runs.slice(0, 8).map((run) => {
                const lesson = courseLesson(run.lesson);
                return (
                  <li
                    key={`${run.at}-${run.lesson}-${String(run.stage)}`}
                    className="flex items-center gap-3 py-2"
                  >
                    <span
                      className={run.passed ? "text-success" : "text-fg-subtle"}
                      aria-hidden="true"
                    >
                      {run.passed ? "✓" : "•"}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {lesson?.title ?? run.lesson}
                      <span className="text-fg-muted">
                        {" "}
                        ·{" "}
                        {lesson?.practice[run.stage]?.title ?? `exercise ${String(run.stage + 1)}`}
                      </span>
                    </span>
                    <span className="tabular-nums">{Math.round(run.wpm)} wpm</span>
                    <span className="w-14 text-end text-fg-muted tabular-nums">
                      {run.accuracy.toFixed(0)}%
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

function ContinueButton({ progress }: { progress: CourseProgress }) {
  const next = nextLesson(progress);
  if (!next) {
    return <p className="font-medium text-success">🎓 Course complete. Revisit any lesson.</p>;
  }
  return (
    <ButtonLink href={`/academy/${COURSE_SLUG}/${next.slug}`}>
      {progress.completed.size === 0 ? "Start the course" : `Continue: ${next.title}`} →
    </ButtonLink>
  );
}

/** The course on the academy home: progress, the next lesson and the six levels. */
export function CourseHome() {
  const progress = useCourseProgress();
  const share = progress.completed.size / COURSE_LESSONS.length;
  return (
    <section aria-labelledby="course-heading" className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 rounded-(--radius-card) border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-accent uppercase">Learning path</p>
            <h2 id="course-heading" className="text-xl font-semibold">
              <Link href={`/academy/${COURSE_SLUG}`} className="hover:underline">
                {COURSE_TITLE}
              </Link>
            </h2>
            <p className="text-sm text-fg-muted">{COURSE_DESCRIPTION}</p>
          </div>
          {progress.loading ? <Spinner /> : <ContinueButton progress={progress} />}
        </div>
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <Meter value={share} label="Course progress" />
          </div>
          <span className="text-sm text-fg-muted tabular-nums">{Math.round(share * 100)}%</span>
        </div>
      </div>
      <LevelCards progress={progress} />
    </section>
  );
}

/** The course page: overall progress, every level's lessons, and the progress panel. */
export function CourseMap() {
  const progress = useCourseProgress();
  const share = progress.completed.size / COURSE_LESSONS.length;
  const next = nextLesson(progress)?.slug ?? null;

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-4">
        <Link href="/academy" className="text-sm text-fg-muted hover:text-fg">
          ← Academy
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{COURSE_TITLE}</h1>
            <p className="mt-1 text-fg-muted">{COURSE_DESCRIPTION}</p>
          </div>
          {!progress.loading && <ContinueButton progress={progress} />}
        </div>
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <Meter value={share} label="Course progress" />
          </div>
          <span className="text-sm text-fg-muted tabular-nums">
            {progress.completed.size}/{COURSE_LESSONS.length} lessons
          </span>
        </div>
        {!progress.signedIn && !progress.loading && (
          <p className="text-sm text-fg-muted">
            <Link
              href={`/login?next=/academy/${COURSE_SLUG}`}
              className="text-accent hover:underline"
            >
              Sign in
            </Link>{" "}
            to keep your progress in your account. As a guest it&apos;s saved on this device.
          </p>
        )}
      </header>

      {progress.loading ? (
        <p className="flex items-center gap-2 text-fg-muted" aria-live="polite">
          <Spinner /> Loading your progress…
        </p>
      ) : (
        COURSE_LEVELS.map((level) => {
          const done = level.lessons.filter((lesson) => progress.completed.has(lesson.slug)).length;
          return (
            <section
              key={level.slug}
              aria-labelledby={`level-${level.slug}`}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id={`level-${level.slug}`} className="text-lg font-semibold">
                  <span className="text-fg-muted">Level {level.level} · </span>
                  {level.title}
                </h2>
                <span className="text-sm text-fg-muted tabular-nums">
                  {done}/{level.lessons.length}
                </span>
              </div>
              <p className="-mt-2 text-sm text-fg-muted">{level.summary}</p>
              <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {level.lessons.map((lesson, index) => (
                  <li key={lesson.slug}>
                    <LessonCard
                      lesson={lesson}
                      number={`${String(level.level)}.${String(index + 1)}`}
                      state={lessonState(lesson, progress, next)}
                    />
                  </li>
                ))}
              </ol>
            </section>
          );
        })
      )}

      <section aria-labelledby="progress-heading" className="flex flex-col gap-4">
        <h2 id="progress-heading" className="text-lg font-semibold">
          Your progress
        </h2>
        <CourseProgressPanel progress={progress} />
      </section>
    </div>
  );
}

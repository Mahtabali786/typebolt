"use client";

import {
  COURSE_LESSONS,
  COURSE_SLUG,
  courseLesson,
  courseLevel,
  guidedSteps,
  keyLabel,
  lessonFocus,
  stageTargets,
  type CourseLesson,
  type KeyStat,
} from "@typinglab/shared";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { GridBoard } from "@/features/typing/components/grid-board";
import { cx } from "@/lib/cx";

import { useLesson } from "../../api";
import { useCourseProgress } from "../lib/use-course-progress";
import { GuidedPractice } from "./guided-practice";
import { KeyboardHands } from "./keyboard-hands";
import { missedKeys, StageRunner, targetText, type StageOutcome } from "./stage-runner";

const PHASES = [
  { id: "intro", label: "Intro" },
  { id: "demo", label: "Demo" },
  { id: "guided", label: "Guided" },
  { id: "practice", label: "Practice" },
  { id: "results", label: "Results" },
] as const;
type Phase = (typeof PHASES)[number]["id"];

/** The keys the demo walks through: the new keys, or the start of the first guided step. */
function demoKeys(lesson: CourseLesson): string[] {
  const fresh = [...new Set(Array.from(lesson.newKeys))];
  if (fresh.length > 0) return fresh;
  const focus = Array.from(lessonFocus(lesson)).filter((key) => key !== " ");
  return [...new Set(focus)].slice(0, 8);
}

function PhaseBar({ phase, onSelect }: { phase: Phase; onSelect: (phase: Phase) => void }) {
  const at = PHASES.findIndex((item) => item.id === phase);
  return (
    <ol className="flex items-center gap-1 overflow-x-auto text-xs sm:gap-2 sm:text-sm">
      {PHASES.map((item, index) => (
        <li key={item.id} className="flex items-center gap-1 sm:gap-2">
          {index > 0 && <span className="h-px w-3 bg-border sm:w-6" aria-hidden="true" />}
          <button
            type="button"
            onClick={() => {
              onSelect(item.id);
            }}
            disabled={index > at}
            aria-current={index === at ? "step" : undefined}
            className={cx(
              "flex items-center gap-1.5 rounded-full px-2.5 py-1 whitespace-nowrap transition-colors",
              index === at
                ? "bg-accent text-accent-fg"
                : index < at
                  ? "bg-accent-soft text-accent hover:bg-accent-soft/70"
                  : "text-fg-subtle",
            )}
          >
            <span className="tabular-nums" aria-hidden="true">
              {index < at ? "✓" : index + 1}
            </span>
            {item.label}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Walks through the lesson's keys: each lights up and its finger reaches, on a loop. */
function Demo({ keys }: { keys: readonly string[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || keys.length < 2) return;
    const timer = setInterval(() => {
      setIndex((value) => (value + 1) % keys.length);
    }, 2400);
    return () => {
      clearInterval(timer);
    };
  }, [paused, keys.length]);
  const char = keys[index] ?? null;
  return (
    <div className="flex flex-col items-center gap-4">
      {keys.length > 1 && (
        <div
          className="flex flex-wrap justify-center gap-2"
          role="group"
          aria-label="Keys to watch"
        >
          {keys.map((key, at) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setIndex(at);
                setPaused(true);
              }}
              aria-pressed={at === index}
              className={cx(
                "min-w-10 rounded-lg border px-3 py-1.5 text-lg font-semibold uppercase transition-colors",
                at === index
                  ? "border-accent bg-accent text-accent-fg"
                  : "border-border bg-surface hover:border-accent/50",
              )}
            >
              {keyLabel(key)}
            </button>
          ))}
        </div>
      )}
      <KeyboardHands char={char} />
    </div>
  );
}

function LessonHeader({ lesson }: { lesson: CourseLesson }) {
  const level = courseLevel(lesson.level);
  const index = COURSE_LESSONS.indexOf(lesson);
  const previous = COURSE_LESSONS[index - 1];
  const next = COURSE_LESSONS[index + 1];
  return (
    <header className="flex flex-col gap-2">
      <nav className="flex flex-wrap items-center justify-between gap-2 text-sm text-fg-muted">
        <Link href={`/academy/${COURSE_SLUG}`} className="hover:text-fg">
          ← Level {lesson.level}: {level?.title}
        </Link>
        <span className="flex gap-3">
          {previous && (
            <Link href={`/academy/${COURSE_SLUG}/${previous.slug}`} className="hover:text-fg">
              ‹ Previous
            </Link>
          )}
          {next && (
            <Link href={`/academy/${COURSE_SLUG}/${next.slug}`} className="hover:text-fg">
              Next ›
            </Link>
          )}
        </span>
      </nav>
      <p className="text-xs font-medium tracking-wide text-accent uppercase">
        Lesson {lesson.level}.{(level?.lessons.indexOf(lesson) ?? 0) + 1}
        {lesson.checkpoint && " · checkpoint"}
      </p>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{lesson.title}</h1>
      <p className="text-fg-muted">{lesson.summary}</p>
    </header>
  );
}

/** Adds up the key statistics of the runs in this visit. */
function combinedStats(outcomes: readonly StageOutcome[]): Record<string, KeyStat> {
  const total: Record<string, KeyStat> = {};
  for (const outcome of outcomes) {
    for (const [char, stat] of Object.entries(outcome.keyStats)) {
      const own = total[char];
      total[char] = own
        ? {
            ...own,
            presses: own.presses + stat.presses,
            errors: own.errors + stat.errors,
            totalLatencyMs: own.totalLatencyMs + stat.totalLatencyMs,
          }
        : { ...stat };
    }
  }
  return total;
}

/**
 * A course lesson, step by step: a visual intro, a demo of each key and finger, guided
 * steps, practice stages that count toward the lesson, then results and the next lesson.
 */
export function CourseLessonView({ slug }: { slug: string }) {
  const lesson = courseLesson(slug);
  const progress = useCourseProgress();
  const server = useLesson(COURSE_SLUG, slug);
  const [phase, setPhase] = useState<Phase>("intro");
  const [playing, setPlaying] = useState<number | null>(null);
  const [outcomes, setOutcomes] = useState<StageOutcome[]>([]);

  const onOutcome = useCallback((outcome: StageOutcome) => {
    setOutcomes((list) => [...list, outcome]);
  }, []);

  const steps = useMemo(() => (lesson ? guidedSteps(lesson) : []), [lesson]);
  const keys = useMemo(() => (lesson ? demoKeys(lesson) : []), [lesson]);

  // A new lesson (previous/next) starts at its intro.
  const [shown, setShown] = useState(slug);
  if (shown !== slug) {
    setShown(slug);
    setPhase("intro");
    setPlaying(null);
    setOutcomes([]);
  }

  if (!lesson) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-error">This lesson doesn&apos;t exist.</p>
        <Link href={`/academy/${COURSE_SLUG}`} className="text-accent hover:underline">
          Back to the course
        </Link>
      </div>
    );
  }

  const status = progress.statuses.get(lesson.slug) ?? "LOCKED";
  const index = COURSE_LESSONS.indexOf(lesson);
  const nextLesson = COURSE_LESSONS[index + 1];
  const guest = !progress.signedIn;
  const exercises = server.data?.exercises ?? [];
  const exerciseId = (stage: number) => exercises[stage]?.id ?? null;

  // Passed stages: from the server's best runs, the device, and this visit.
  const passedStage = (stage: number) =>
    outcomes.some((outcome) => outcome.stage === stage && outcome.passed) ||
    (guest
      ? progress.runs.some((run) => run.lesson === lesson.slug && run.stage === stage && run.passed)
      : exercises[stage]?.best?.passed === true);
  const allPassed = lesson.practice.every((_, stage) => passedStage(stage));
  const completed =
    status === "COMPLETED" || outcomes.some((outcome) => outcome.lessonCompleted) || allPassed;

  if (progress.loading) {
    return (
      <p className="flex items-center gap-2 text-fg-muted" aria-live="polite">
        <Spinner /> Loading lesson…
      </p>
    );
  }

  if (status === "LOCKED") {
    const open = COURSE_LESSONS.find((item) => progress.statuses.get(item.slug) !== "COMPLETED");
    return (
      <div className="flex flex-col gap-8">
        <LessonHeader lesson={lesson} />
        <div className="flex flex-col items-start gap-3 rounded-(--radius-card) border border-border bg-surface p-6">
          <p className="text-lg font-semibold">🔒 This lesson is locked</p>
          <p className="text-fg-muted">
            Lessons open one after another. Finish the lessons before this one to unlock it.
          </p>
          {open && (
            <ButtonLink href={`/academy/${COURSE_SLUG}/${open.slug}`}>
              Continue with {open.title}
            </ButtonLink>
          )}
        </div>
        <KeyboardHands char={keys[0] ?? null} caption={false} />
      </div>
    );
  }

  // A practice stage in progress takes the whole page.
  if (phase === "practice" && playing !== null) {
    const following = lesson.practice.findIndex(
      (_, stage) => stage > playing && !passedStage(stage),
    );
    return (
      <StageRunner
        key={String(playing)}
        lesson={lesson}
        stageIndex={playing}
        exerciseId={exerciseId(playing)}
        guest={guest}
        onOutcome={onOutcome}
        nextLabel={
          following === -1 ? "See results" : `Next: ${lesson.practice[following]?.title ?? ""}`
        }
        onNext={() => {
          if (following === -1) {
            setPlaying(null);
            setPhase("results");
          } else {
            setPlaying(following);
          }
          window.scrollTo({ top: 0 });
        }}
        onExit={() => {
          setPlaying(null);
        }}
      />
    );
  }

  const visitStats = combinedStats(outcomes);
  const missed = missedKeys(visitStats, 10);
  const best = outcomes.reduce<StageOutcome | null>(
    (top, outcome) => (!top || outcome.wpm > top.wpm ? outcome : top),
    null,
  );

  return (
    <div className="flex flex-col gap-6">
      <LessonHeader lesson={lesson} />
      <PhaseBar phase={phase} onSelect={setPhase} />
      {Boolean(progress.error) && (
        <Alert tone="error">
          Couldn&apos;t load your saved progress. Showing this device&apos;s.
        </Alert>
      )}

      {phase === "intro" && (
        <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,20rem)_1fr]">
          <div className="flex flex-col gap-4">
            <ul className="flex flex-col gap-3">
              {lesson.intro.map((point) => (
                <li key={point} className="flex gap-3 leading-relaxed">
                  <span
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-accent"
                    aria-hidden="true"
                  />
                  {point}
                </li>
              ))}
            </ul>
            {keys.length > 0 && lesson.newKeys.length > 0 && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
                New keys:
                {keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded-md border border-border bg-surface px-2 py-0.5 font-semibold text-fg uppercase"
                  >
                    {keyLabel(key)}
                  </kbd>
                ))}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => {
                  setPhase("demo");
                }}
              >
                Show me →
              </Button>
              {completed && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setPhase("practice");
                  }}
                >
                  Go to practice
                </Button>
              )}
            </div>
          </div>
          <KeyboardHands char={keys[0] ?? null} caption={false} />
        </section>
      )}

      {phase === "demo" && (
        <section className="flex flex-col gap-5">
          <p className="text-center text-fg-muted">
            Watch the lit finger travel from its home key to the key and back.
          </p>
          <Demo keys={keys} />
          <div className="flex justify-center">
            <Button
              onClick={() => {
                setPhase("guided");
              }}
            >
              Try it yourself →
            </Button>
          </div>
        </section>
      )}

      {phase === "guided" && (
        <GuidedPractice
          steps={steps}
          onComplete={() => {
            setPhase("practice");
            window.scrollTo({ top: 0 });
          }}
        />
      )}

      {phase === "practice" && (
        <section className="flex flex-col gap-4">
          <p className="text-fg-muted">
            Now on your own. Pass every exercise to complete the lesson. The keyboard keeps showing
            the next key and finger.
          </p>
          {lesson.tips.length > 0 && (
            <p className="text-sm text-fg-muted">
              <span className="font-medium text-fg">Tip:</span> {lesson.tips[0]}
            </p>
          )}
          <ol className="flex flex-col gap-3">
            {lesson.practice.map((stage, stageIndex) => {
              const done = passedStage(stageIndex);
              const best = exercises[stageIndex]?.best;
              return (
                <li
                  key={`${stage.title}-${String(stageIndex)}`}
                  className={cx(
                    "flex flex-wrap items-center gap-4 rounded-(--radius-card) border bg-surface p-4",
                    done ? "border-success/40" : "border-border",
                  )}
                >
                  <span
                    className={cx(
                      "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                      done ? "bg-success text-white" : "bg-surface-muted text-fg-muted",
                    )}
                  >
                    {done ? "✓" : stageIndex + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{stage.title}</p>
                    <p className="text-xs text-fg-muted">
                      Target: {targetText(stageTargets(lesson, stage))}
                      {best &&
                        ` · best ${String(Math.round(best.wpm))} wpm, ${best.accuracy.toFixed(1)}%`}
                    </p>
                  </div>
                  <Button
                    variant={done ? "secondary" : "primary"}
                    onClick={() => {
                      setPlaying(stageIndex);
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    {done ? "Practise again" : "Start"}
                  </Button>
                </li>
              );
            })}
          </ol>
          {guest && (
            <p className="text-xs text-fg-muted">
              <Link
                href={`/login?next=/academy/${COURSE_SLUG}/${lesson.slug}`}
                className="text-accent hover:underline"
              >
                Sign in
              </Link>{" "}
              to save your progress to your account. As a guest it stays on this device.
            </p>
          )}
          {outcomes.length > 0 && (
            <Button
              variant="secondary"
              className="self-start"
              onClick={() => {
                setPhase("results");
              }}
            >
              See results
            </Button>
          )}
        </section>
      )}

      {phase === "results" && (
        <section className="flex flex-col gap-6">
          <div
            className={cx(
              "flex flex-col gap-2 rounded-(--radius-card) border p-6",
              completed ? "border-success/40 bg-success/5" : "border-border bg-surface",
            )}
          >
            <p className={cx("text-xl font-semibold", completed && "text-success")}>
              {completed ? "🎉 Lesson complete" : "Keep going"}
            </p>
            <p className="text-fg-muted">
              {completed
                ? nextLesson
                  ? `${nextLesson.title} is unlocked.`
                  : "You've finished the whole course."
                : "Pass every practice exercise to complete this lesson."}
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              {completed && nextLesson && (
                <ButtonLink href={`/academy/${COURSE_SLUG}/${nextLesson.slug}`}>
                  Next lesson: {nextLesson.title} →
                </ButtonLink>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  setPhase("practice");
                }}
              >
                Back to practice
              </Button>
              <ButtonLink href={`/academy/${COURSE_SLUG}`} variant="ghost">
                Course map
              </ButtonLink>
            </div>
          </div>
          {outcomes.length > 0 && (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-surface p-3">
                <dt className="text-xs text-fg-muted">Runs</dt>
                <dd className="text-2xl font-semibold tabular-nums">{outcomes.length}</dd>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <dt className="text-xs text-fg-muted">Best speed</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {Math.round(best?.wpm ?? 0)} wpm
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <dt className="text-xs text-fg-muted">Average accuracy</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {(
                    outcomes.reduce((sum, outcome) => sum + outcome.accuracy, 0) / outcomes.length
                  ).toFixed(1)}
                  %
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <dt className="text-xs text-fg-muted">Exercises passed</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {lesson.practice.filter((_, stage) => passedStage(stage)).length}/
                  {lesson.practice.length}
                </dd>
              </div>
            </dl>
          )}
          {outcomes.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold">Where the mistakes were</h2>
              {missed.length === 0 ? (
                <p className="text-sm text-success">No missed keys. Clean work.</p>
              ) : (
                <div className="hidden md:block">
                  <GridBoard mode="HEAT" layout="qwerty-us" keyStats={visitStats} />
                </div>
              )}
              {missed.length > 0 && (
                <p className="text-sm text-fg-muted">
                  Most missed:{" "}
                  {missed.map((item) => (
                    <kbd key={item.char} className="me-1 text-error">
                      {item.char}
                    </kbd>
                  ))}
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

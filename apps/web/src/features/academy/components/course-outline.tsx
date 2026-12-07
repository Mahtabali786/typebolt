"use client";

import type { LessonOutline } from "@typinglab/shared";
import Link from "next/link";

import { Spinner } from "@/components/ui/spinner";
import { ApiError, errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useCourse } from "../api";
import { CATEGORY_LABELS, LEVEL_LABELS, STATUS_LABELS } from "../lib/format";

const STATUS_STYLES = {
  LOCKED: "text-fg-subtle",
  AVAILABLE: "text-accent",
  IN_PROGRESS: "text-warning",
  COMPLETED: "text-success",
} as const;

function LessonRow({ course, lesson }: { course: string; lesson: LessonOutline }) {
  const locked = lesson.status === "LOCKED";
  const body = (
    <>
      <span className="w-10 shrink-0 text-xs text-fg-muted tabular-nums">
        {lesson.unit}.{lesson.position}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          {lesson.title}
          {lesson.kind !== "LESSON" && (
            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-fg-muted">
              {lesson.kind === "CHECKPOINT" ? "Checkpoint" : "Exam"}
            </span>
          )}
        </span>
        {lesson.description && (
          <span className="block text-sm text-fg-muted">{lesson.description}</span>
        )}
      </span>
      <span className="hidden text-xs text-fg-muted sm:block">
        {lesson.exerciseCount} exercise{lesson.exerciseCount === 1 ? "" : "s"}
      </span>
      <span className={cx("w-24 text-end text-sm font-medium", STATUS_STYLES[lesson.status])}>
        {locked && <span aria-hidden>🔒 </span>}
        {STATUS_LABELS[lesson.status]}
      </span>
    </>
  );
  const classes = "flex items-center gap-4 rounded-lg px-4 py-3";
  return locked ? (
    <li className={cx(classes, "opacity-70")}>{body}</li>
  ) : (
    <li>
      <Link
        href={`/academy/${course}/${lesson.slug}`}
        className={cx(classes, "hover:bg-surface-muted")}
      >
        {body}
      </Link>
    </li>
  );
}

/** A course and its lessons, with the signed-in user's progress and unlock state. */
export function CourseOutline({ slug }: { slug: string }) {
  const course = useCourse(slug);

  if (course.isPending) {
    return (
      <p className="flex items-center gap-2 text-fg-muted" aria-live="polite">
        <Spinner /> Loading course…
      </p>
    );
  }
  if (course.isError) {
    return (
      <p className="text-error">
        {course.error instanceof ApiError && course.error.status === 404
          ? "This course doesn't exist or isn't published."
          : errorMessage(course.error)}
      </p>
    );
  }

  const { data } = course;
  const units = [...new Set(data.lessons.map((lesson) => lesson.unit))];
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <Link href="/academy" className="text-sm text-fg-muted hover:text-fg">
          ← Academy
        </Link>
        <p className="text-xs font-medium tracking-wide text-accent uppercase">
          {LEVEL_LABELS[data.level]} · {CATEGORY_LABELS[data.category]}
        </p>
        <h1 className="text-2xl font-bold tracking-tight">{data.title}</h1>
        <p className="max-w-2xl text-fg-muted">{data.description}</p>
        {data.progress ? (
          <p className="text-sm text-fg-muted">
            {data.progress.completed} of {data.progress.total} lessons completed
          </p>
        ) : (
          <p className="text-sm text-fg-muted">
            <Link href={`/login?next=/academy/${slug}`} className="text-accent hover:underline">
              Sign in
            </Link>{" "}
            to track your progress and unlock lessons as you go.
          </p>
        )}
      </header>
      {units.map((unit) => (
        <section
          key={unit}
          aria-labelledby={`unit-${String(unit)}`}
          className="flex flex-col gap-1"
        >
          <h2 id={`unit-${String(unit)}`} className="px-4 text-sm font-semibold text-fg-muted">
            Unit {unit}
          </h2>
          <ol className="divide-y divide-border rounded-(--radius-card) border border-border bg-surface">
            {data.lessons
              .filter((lesson) => lesson.unit === unit)
              .map((lesson) => (
                <LessonRow key={lesson.id} course={slug} lesson={lesson} />
              ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

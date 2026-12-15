"use client";

import { COURSE_SLUG, type CourseSummary } from "@typinglab/shared";
import Link from "next/link";

import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { useCourses } from "../api";
import { CourseHome } from "../course/components/course-map";
import { CATEGORY_LABELS, isLevelCourse, LEVEL_LABELS, LEVELS } from "../lib/format";

function ProgressBar({ completed, total }: { completed: number; total: number }) {
  const share = total === 0 ? 0 : completed / total;
  return (
    <div className="flex items-center gap-2 text-xs text-fg-muted">
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={completed}
        aria-label="Lessons completed"
      >
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${String(share * 100)}%` }}
        />
      </div>
      <span className="tabular-nums">
        {completed}/{total}
      </span>
    </div>
  );
}

function CourseCard({ course }: { course: CourseSummary }) {
  return (
    <Link
      href={`/academy/${course.slug}`}
      className="flex flex-col gap-3 rounded-(--radius-card) border border-border bg-surface p-5 transition-colors hover:border-accent/50"
    >
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent">
          {LEVEL_LABELS[course.level]}
        </span>
        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-fg-muted">
          {CATEGORY_LABELS[course.category]}
        </span>
      </div>
      <div>
        <h3 className="font-semibold">{course.title}</h3>
        <p className="mt-1 text-sm text-fg-muted">{course.description}</p>
      </div>
      <div className="mt-auto">
        {course.progress ? (
          <ProgressBar completed={course.progress.completed} total={course.progress.total} />
        ) : (
          <p className="text-xs text-fg-muted">{course.lessonCount} lessons</p>
        )}
      </div>
    </Link>
  );
}

/** The academy home: the three levels in order, then specialised training. */
export function CourseCatalog() {
  const courses = useCourses();

  if (courses.isPending) {
    return (
      <p className="flex items-center gap-2 text-fg-muted" aria-live="polite">
        <Spinner /> Loading courses…
      </p>
    );
  }
  if (courses.isError) {
    return (
      <p className="text-error">Couldn&apos;t load the academy: {errorMessage(courses.error)}</p>
    );
  }

  // The touch-typing course has its own section; other level courses (added by admins) follow.
  const levels = courses.data
    .filter((course) => isLevelCourse(course.category) && course.slug !== COURSE_SLUG)
    .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
  const specialised = courses.data.filter((course) => !isLevelCourse(course.category));

  return (
    <div className="flex flex-col gap-10">
      <CourseHome />
      {levels.length > 0 && (
        <section aria-labelledby="levels-heading" className="flex flex-col gap-4">
          <div>
            <h2 id="levels-heading" className="text-lg font-semibold">
              More courses
            </h2>
            <p className="text-sm text-fg-muted">
              Further structured courses. Each lesson unlocks the next.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {levels.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </section>
      )}
      {specialised.length > 0 && (
        <section aria-labelledby="specialised-heading" className="flex flex-col gap-4">
          <div>
            <h2 id="specialised-heading" className="text-lg font-semibold">
              Specialised training
            </h2>
            <p className="text-sm text-fg-muted">
              Code, data entry, the numeric keypad, long documents, transcription and other
              languages.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {specialised.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

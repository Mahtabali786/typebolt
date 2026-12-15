import { COURSE_SLUG, RETIRED_COURSE_SLUGS } from "@typinglab/shared";
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { LessonView } from "@/features/academy/components/lesson-view";
import { CourseLessonView } from "@/features/academy/course/components/course-lesson";

export const metadata: Metadata = { title: "Lesson" };

export default async function LessonPage({ params }: PageProps<"/academy/[course]/[lesson]">) {
  const { course, lesson } = await params;
  if (RETIRED_COURSE_SLUGS.includes(course)) permanentRedirect(`/academy/${COURSE_SLUG}`);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        {course === COURSE_SLUG ? (
          <CourseLessonView slug={lesson} />
        ) : (
          <LessonView course={course} slug={lesson} />
        )}
      </main>
    </>
  );
}

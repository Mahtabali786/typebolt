import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { LessonView } from "@/features/academy/components/lesson-view";

export const metadata: Metadata = { title: "Lesson" };

export default async function LessonPage({ params }: PageProps<"/academy/[course]/[lesson]">) {
  const { course, lesson } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-6 pt-8 pb-24">
        <LessonView course={course} slug={lesson} />
      </main>
    </>
  );
}

import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { LessonView } from "@/features/academy/components/lesson-view";

export const metadata: Metadata = { title: "Lesson" };

export default async function LessonPage({ params }: PageProps<"/academy/[course]/[lesson]">) {
  const { course, lesson } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        <LessonView course={course} slug={lesson} />
      </main>
    </>
  );
}

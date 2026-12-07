import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { CourseOutline } from "@/features/academy/components/course-outline";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({ params }: PageProps<"/academy/[course]">) {
  const { course } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl px-6 pt-8 pb-24">
        <CourseOutline slug={course} />
      </main>
    </>
  );
}

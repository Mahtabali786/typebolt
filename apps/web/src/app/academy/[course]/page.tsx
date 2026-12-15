import { COURSE_SLUG, RETIRED_COURSE_SLUGS, courseSummarySchema } from "@typinglab/shared";
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { CourseOutline } from "@/features/academy/components/course-outline";
import { CourseMap } from "@/features/academy/course/components/course-map";
import { catalogueMetadata } from "@/features/seo/metadata";
import { fetchCatalogue } from "@/lib/server-api-cached";

export async function generateMetadata({
  params,
}: PageProps<"/academy/[course]">): Promise<Metadata> {
  const { course } = await params;
  const slug = encodeURIComponent(course);
  const data = await fetchCatalogue(`/courses/${slug}`, courseSummarySchema);
  return catalogueMetadata(data, `/academy/${slug}`, "Course");
}

export default async function CoursePage({ params }: PageProps<"/academy/[course]">) {
  const { course } = await params;
  // The old level courses became the touch-typing course.
  if (RETIRED_COURSE_SLUGS.includes(course)) permanentRedirect(`/academy/${COURSE_SLUG}`);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        {course === COURSE_SLUG ? <CourseMap /> : <CourseOutline slug={course} />}
      </main>
    </>
  );
}

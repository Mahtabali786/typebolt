import { COURSE_SLUG, RETIRED_COURSE_SLUGS, courseSummarySchema } from "@typinglab/shared";
import type { Metadata } from "next";
import { permanentRedirect, redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { CourseOutline } from "@/features/academy/components/course-outline";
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
  // The old level courses became the touch-typing course, whose path is the academy home.
  if (RETIRED_COURSE_SLUGS.includes(course)) permanentRedirect("/academy");
  if (course === COURSE_SLUG) redirect("/academy");
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <CourseOutline slug={course} />
        </div>
      </main>
    </>
  );
}

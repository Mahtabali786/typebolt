import { courseSummarySchema } from "@typinglab/shared";
import type { Metadata } from "next";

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
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        <CourseOutline slug={course} />
      </main>
    </>
  );
}

import { courseSummarySchema } from "@typinglab/shared";
import Link from "next/link";
import { z } from "zod";

import { ButtonLink } from "@/components/ui/button";
import { LandingPageView } from "@/features/seo/components/landing-page";
import { TYPING_LESSONS } from "@/features/seo/landing-pages";
import { landingMetadata } from "@/features/seo/metadata";
import { fetchCatalogue } from "@/lib/server-api-cached";

export const metadata = landingMetadata(TYPING_LESSONS);

/** Rebuilt hourly so new courses appear without a deploy. */
export const revalidate = 3600;

export default async function TypingLessonsPage() {
  const courses = await fetchCatalogue("/courses", z.array(courseSummarySchema));
  return (
    <LandingPageView page={TYPING_LESSONS}>
      {courses && courses.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold tracking-tight">Courses</h2>
          <ul className="mt-3 space-y-3">
            {courses.map((course) => (
              <li key={course.id}>
                <Link
                  href={`/academy/${course.slug}`}
                  className="font-medium text-accent hover:underline"
                >
                  {course.title}
                </Link>
                <span className="ml-2 text-xs text-fg-muted">
                  {course.lessonCount} lessons · {course.level.toLowerCase()}
                </span>
                <p className="text-sm text-fg-muted">{course.description}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ButtonLink href="/academy">Start the first lesson</ButtonLink>
    </LandingPageView>
  );
}

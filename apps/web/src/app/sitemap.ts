import { courseSummarySchema, examSummarySchema } from "@typinglab/shared";
import type { MetadataRoute } from "next";
import { z } from "zod";

import { LANDING_PAGES } from "@/features/seo/landing-pages";
import { fetchCatalogue } from "@/lib/server-api-cached";
import { absoluteUrl } from "@/lib/site";

/** Regenerated hourly, so new courses and exams are listed without a deploy. */
export const revalidate = 3600;

/**
 * Public, indexable pages only: the home page (the typing test), the landing pages, the course and exam
 * catalogues, leaderboards, the race lobby and competitions. Accounts, profiles, results and rooms are excluded.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [courses, exams] = await Promise.all([
    fetchCatalogue("/courses", z.array(courseSummarySchema)),
    fetchCatalogue("/exams", z.array(examSummarySchema)),
  ]);
  const entry = (
    path: string,
    priority: number,
    changeFrequency: "daily" | "weekly" | "monthly" = "monthly",
  ) => ({ url: absoluteUrl(path), priority, changeFrequency });

  return [
    entry("/", 1, "weekly"),
    ...LANDING_PAGES.filter((page) => page.path !== "/").map((page) => entry(page.path, 0.8)),
    entry("/academy", 0.7, "weekly"),
    ...(courses ?? []).map((course) => entry(`/academy/${course.slug}`, 0.6)),
    entry("/exams", 0.7, "weekly"),
    ...(exams ?? []).map((exam) => entry(`/exams/${exam.slug}`, 0.5)),
    entry("/leaderboards", 0.5, "daily"),
    entry("/race", 0.6, "daily"),
    entry("/competitions", 0.6, "daily"),
  ];
}

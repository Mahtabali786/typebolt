import { examSummarySchema } from "@typinglab/shared";
import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ExamRoom } from "@/features/academy/components/exam-room";
import { catalogueMetadata } from "@/features/seo/metadata";
import { fetchCatalogue } from "@/lib/server-api-cached";

export async function generateMetadata({ params }: PageProps<"/exams/[slug]">): Promise<Metadata> {
  const slug = encodeURIComponent((await params).slug);
  const data = await fetchCatalogue(`/exams/${slug}`, examSummarySchema);
  return catalogueMetadata(data, `/exams/${slug}`, "Exam");
}

export default async function ExamPage({ params }: PageProps<"/exams/[slug]">) {
  const { slug } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl px-6 pt-8 pb-24">
        <ExamRoom slug={slug} />
      </main>
    </>
  );
}

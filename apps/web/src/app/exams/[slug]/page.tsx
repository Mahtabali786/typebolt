import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ExamRoom } from "@/features/academy/components/exam-room";

export const metadata: Metadata = { title: "Exam" };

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

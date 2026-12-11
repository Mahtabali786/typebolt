import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ExamReport } from "@/features/academy/components/exam-report";
import { RequireAuth } from "@/features/auth/components/require-auth";

export const metadata: Metadata = { title: "Exam report", robots: { index: false } };

export default async function ExamReportPage({ params }: PageProps<"/exams/results/[attemptId]">) {
  const { attemptId } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        <RequireAuth>
          <ExamReport attemptId={attemptId} />
        </RequireAuth>
      </main>
    </>
  );
}

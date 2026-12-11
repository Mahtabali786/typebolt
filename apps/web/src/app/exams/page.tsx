import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ExamCatalog } from "@/features/academy/components/exam-catalog";

export const metadata: Metadata = {
  title: "Typing exams",
  description: "Realistic timed typing examinations with pass/fail reports.",
  alternates: { canonical: "/exams" },
};

export default function ExamsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        <header className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight">Examination simulator</h1>
          <p className="text-fg-muted">
            Timed exams like those used for clerical, data-entry and typist posts, marked against
            fixed criteria.
          </p>
        </header>
        <ExamCatalog />
      </main>
    </>
  );
}

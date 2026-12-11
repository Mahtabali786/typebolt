import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { CourseCatalog } from "@/features/academy/components/course-catalog";

export const metadata: Metadata = {
  title: "Typing Academy",
  description: "Structured touch-typing lessons from the home row to speed and specialised skills.",
  alternates: { canonical: "/academy" },
};

export default function AcademyPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        <header className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight">Typing Academy</h1>
          <p className="text-fg-muted">
            Learn to touch type step by step, then train for code, data entry and more.
          </p>
        </header>
        <CourseCatalog />
      </main>
    </>
  );
}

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
      <main className="aj-root mx-auto w-full max-w-page page-x pt-2 pb-24">
        <CourseCatalog />
      </main>
    </>
  );
}

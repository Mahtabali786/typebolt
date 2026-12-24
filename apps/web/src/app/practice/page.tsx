import type { Metadata } from "next";
import { Suspense } from "react";

import { SiteHeader } from "@/components/site-header";
import {
  PracticeDashboard,
  PracticeLoading,
} from "@/features/practice/components/practice-dashboard";

// The visitor's own plan; /typing-practice is the page for search.
export const metadata: Metadata = {
  title: "Practice",
  robots: { index: false, follow: true },
};

export default function PracticePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        {/* Open to visitors (drills run unsaved). The plan reads `?keys=`. */}
        <Suspense fallback={<PracticeLoading />}>
          <PracticeDashboard />
        </Suspense>
      </main>
    </>
  );
}

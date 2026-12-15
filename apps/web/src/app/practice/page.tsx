import type { Metadata } from "next";
import { Suspense } from "react";

import { SiteHeader } from "@/components/site-header";
import { PracticeDashboard } from "@/features/practice/components/practice-dashboard";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        {/* Open to visitors (drills run unsaved). The plan reads `?keys=`. */}
        <Suspense>
          <PracticeDashboard />
        </Suspense>
      </main>
    </>
  );
}

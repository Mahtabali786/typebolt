import type { Metadata } from "next";
import { Suspense } from "react";

import { SiteHeader } from "@/components/site-header";
import { PracticeDashboard } from "@/features/practice/components/practice-dashboard";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        {/* Open to visitors (drills run unsaved). The plan reads `?keys=`. */}
        <Suspense>
          <PracticeDashboard />
        </Suspense>
      </main>
    </>
  );
}

import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { RequireAuth } from "@/features/auth/components/require-auth";
import { PracticeDashboard } from "@/features/practice/components/practice-dashboard";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        <RequireAuth>
          <PracticeDashboard />
        </RequireAuth>
      </main>
    </>
  );
}

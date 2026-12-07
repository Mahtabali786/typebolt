import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { RequireAuth } from "@/features/auth/components/require-auth";
import { PracticeDashboard } from "@/features/practice/components/practice-dashboard";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-6 pt-8 pb-24">
        <RequireAuth>
          <PracticeDashboard />
        </RequireAuth>
      </main>
    </>
  );
}

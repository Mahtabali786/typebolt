import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { AnalyticsDashboard } from "@/features/analytics/components/analytics-dashboard";
import { RequireAuth } from "@/features/auth/components/require-auth";

export const metadata: Metadata = { title: "Analytics" };

export default function AnalyticsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[96rem] px-4 pt-6 pb-24 sm:px-6 lg:px-8">
        <RequireAuth>
          <AnalyticsDashboard />
        </RequireAuth>
      </main>
    </>
  );
}

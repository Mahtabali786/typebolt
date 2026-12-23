import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { AnalyticsDashboard } from "@/features/analytics/components/analytics-dashboard";
import { RequireAuth } from "@/features/auth/components/require-auth";

export const metadata: Metadata = { title: "Analytics", robots: { index: false } };

export default function AnalyticsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <RequireAuth>
          <AnalyticsDashboard />
        </RequireAuth>
      </main>
    </>
  );
}

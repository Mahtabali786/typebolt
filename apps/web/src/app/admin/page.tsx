import type { Metadata } from "next";

import { DashboardView } from "@/features/admin/components/dashboard-view";

export const metadata: Metadata = { title: "Overview" };

export default function AdminOverviewPage() {
  return <DashboardView />;
}

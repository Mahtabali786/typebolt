import type { Metadata } from "next";

import { CompetitionsView } from "@/features/admin/components/competitions-view";

export const metadata: Metadata = { title: "Competitions" };

export default function AdminCompetitionsPage() {
  return <CompetitionsView />;
}

import type { Metadata } from "next";

import { AchievementsView } from "@/features/admin/components/achievements-view";

export const metadata: Metadata = { title: "Achievements" };

export default function AdminAchievementsPage() {
  return <AchievementsView />;
}

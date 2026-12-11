import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { AchievementGrid } from "@/features/achievements/components/achievement-grid";

export const metadata: Metadata = { title: "Achievements" };

export default function AchievementsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        <h1 className="mb-6 text-2xl font-bold tracking-tight">Achievements</h1>
        <AchievementGrid />
      </main>
    </>
  );
}

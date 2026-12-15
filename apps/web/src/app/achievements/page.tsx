import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { AchievementGallery } from "@/features/achievements/components/achievement-gallery";

export const metadata: Metadata = {
  title: "Achievements and ranks",
  description:
    "Level up from Beginner to Grandmaster: collect badges, trophies and medals for speed, accuracy, streaks and races.",
};

export default function AchievementsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        <h1 className="mb-6 text-2xl font-bold tracking-tight">Achievements</h1>
        <AchievementGallery />
      </main>
    </>
  );
}

import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { AchievementGallery } from "@/features/achievements/components/achievement-gallery";

export const metadata: Metadata = {
  title: "Achievements and ranks",
  description:
    "Level up from Beginner to Grandmaster: collect badges, trophies and medals for speed, accuracy, streaks and races.",
  robots: { index: false, follow: true },
};

export default function AchievementsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <h1 className="mb-6 text-2xl font-bold tracking-tight">Achievements</h1>
          <AchievementGallery />
        </div>
      </main>
    </>
  );
}

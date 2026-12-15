import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { LeaderboardView } from "@/features/leaderboards/components/leaderboard-view";

export const metadata: Metadata = {
  title: "Typing speed leaderboards",
  description: "The fastest verified typists on TypeBolt, by test length, language and period.",
  alternates: { canonical: "/leaderboards" },
};

export default function LeaderboardsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[96rem] px-4 pt-6 pb-24 sm:px-6 lg:px-8">
        <LeaderboardView />
      </main>
    </>
  );
}

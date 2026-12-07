import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { LeaderboardView } from "@/features/leaderboards/components/leaderboard-view";

export const metadata: Metadata = { title: "Leaderboards" };

export default function LeaderboardsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-6 pt-8 pb-24">
        <h1 className="mb-6 text-2xl font-bold tracking-tight">Leaderboards</h1>
        <LeaderboardView />
      </main>
    </>
  );
}

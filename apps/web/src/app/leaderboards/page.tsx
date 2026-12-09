import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { LeaderboardView } from "@/features/leaderboards/components/leaderboard-view";

export const metadata: Metadata = {
  title: "Typing speed leaderboards",
  description: "The fastest verified typists on TypingLab, by test length, language and period.",
  alternates: { canonical: "/leaderboards" },
};

export default function LeaderboardsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-6 pt-10 pb-24">
        <header className="mb-8">
          <p className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">Rankings</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Leaderboards</h1>
          <p className="mt-2 max-w-xl text-sm text-fg-muted">
            The fastest verified typists by test length, language and period, the most race wins,
            and this season&apos;s ranked ratings.
          </p>
        </header>
        <LeaderboardView />
      </main>
    </>
  );
}

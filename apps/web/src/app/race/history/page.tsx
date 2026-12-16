import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { RaceHistory } from "@/features/multiplayer/components/race-history";

export const metadata: Metadata = { title: "Race history" };

export default function RaceHistoryPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <h1 className="mb-6 text-2xl font-bold tracking-tight">Race history</h1>
          <RaceHistory />
        </div>
      </main>
    </>
  );
}

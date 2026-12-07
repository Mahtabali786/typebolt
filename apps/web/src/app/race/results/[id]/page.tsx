import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { RaceResultView } from "@/features/multiplayer/components/race-result";

export const metadata: Metadata = { title: "Race results" };

export default async function RaceResultPage({ params }: PageProps<"/race/results/[id]">) {
  const { id } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-6 pt-8 pb-24">
        <RaceResultView competitionId={id} />
      </main>
    </>
  );
}

import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { RaceResultView } from "@/features/multiplayer/components/race-result";

export const metadata: Metadata = { title: "Race results" };

export default async function RaceResultPage({ params }: PageProps<"/race/results/[id]">) {
  const { id } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        <RaceResultView competitionId={id} />
      </main>
    </>
  );
}

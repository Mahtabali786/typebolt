import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { RequireAuth } from "@/features/auth/components/require-auth";
import { RaceResultView } from "@/features/multiplayer/components/race-result";

export const metadata: Metadata = { title: "Race results", robots: { index: false } };

export default async function RaceResultPage({ params }: PageProps<"/race/results/[id]">) {
  const { id } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <RequireAuth>
            <RaceResultView competitionId={id} />
          </RequireAuth>
        </div>
      </main>
    </>
  );
}

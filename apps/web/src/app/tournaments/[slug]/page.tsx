import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { TournamentView } from "@/features/tournaments/components/tournament-view";

export const metadata: Metadata = { title: "Weekly tournament" };

export default async function TournamentPage({ params }: PageProps<"/tournaments/[slug]">) {
  const { slug } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <TournamentView slug={slug.toLowerCase()} />
        </div>
      </main>
    </>
  );
}

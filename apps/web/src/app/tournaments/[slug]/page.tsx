import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { TournamentView } from "@/features/tournaments/components/tournament-view";

export const metadata: Metadata = { title: "Weekly tournament" };

export default async function TournamentPage({ params }: PageProps<"/tournaments/[slug]">) {
  const { slug } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-6 pt-8 pb-24">
        <TournamentView slug={slug.toLowerCase()} />
      </main>
    </>
  );
}

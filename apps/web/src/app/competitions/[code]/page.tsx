import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ContestView } from "@/features/contests/components/contest-view";

export const metadata: Metadata = {
  title: "Typing competition",
  // Competitions come and go (and private ones are shared by link only).
  robots: { index: false },
};

export default async function CompetitionPage({ params }: PageProps<"/competitions/[code]">) {
  const { code } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-4 pb-24 sm:px-6 lg:px-8">
        <ContestView code={code.toLowerCase()} />
      </main>
    </>
  );
}

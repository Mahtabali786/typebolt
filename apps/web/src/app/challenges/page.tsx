import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ChallengesView } from "@/features/challenges/components/challenges-view";

export const metadata: Metadata = { title: "Challenges" };

export default function ChallengesPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-6 pt-8 pb-24">
        <ChallengesView />
      </main>
    </>
  );
}

import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ChallengesView } from "@/features/challenges/components/challenges-view";

export const metadata: Metadata = { title: "Challenges" };

export default function ChallengesPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <ChallengesView />
        </div>
      </main>
    </>
  );
}

import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { RaceLobby } from "@/features/multiplayer/components/race-lobby";

export const metadata: Metadata = {
  title: "Multiplayer typing races",
  description: "Race other typists live in public or private rooms.",
};

export default function RacePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-10 pb-24 sm:px-6 lg:px-8">
        <RaceLobby />
      </main>
    </>
  );
}

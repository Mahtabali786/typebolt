import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { RaceLobby } from "@/features/multiplayer/components/race-lobby";

export const metadata: Metadata = {
  title: "Typing races",
  description: "Race other typists live in public or private rooms.",
};

export default function RacePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-6 pt-8 pb-24">
        <header className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight">Typing races</h1>
          <p className="text-fg-muted">
            Type the same text as other players in real time. Results are scored by the server.
          </p>
        </header>
        <RaceLobby />
      </main>
    </>
  );
}

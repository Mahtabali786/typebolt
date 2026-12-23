import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { RaceRoomView } from "@/features/multiplayer/components/race-room";
import { WatchRaceView } from "@/features/multiplayer/components/watch-race";

export const metadata: Metadata = { title: "Race room", robots: { index: false } };

export default async function RaceRoomPage({ params, searchParams }: PageProps<"/race/[code]">) {
  const { code } = await params;
  // ?watch=1: follow the race without taking part.
  const watch = (await searchParams).watch === "1";
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-8 pb-24">
        {watch ? (
          <WatchRaceView code={code.toUpperCase()} />
        ) : (
          <RaceRoomView code={code.toUpperCase()} />
        )}
      </main>
    </>
  );
}

import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { RaceRoomView } from "@/features/multiplayer/components/race-room";

export const metadata: Metadata = { title: "Race room" };

export default async function RaceRoomPage({ params }: PageProps<"/race/[code]">) {
  const { code } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-6 pt-8 pb-24">
        <RaceRoomView code={code.toUpperCase()} />
      </main>
    </>
  );
}

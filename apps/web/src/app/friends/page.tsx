import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { FriendsView } from "@/features/social/components/friends-view";

export const metadata: Metadata = { title: "Friends" };

export default function FriendsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        <h1 className="mb-6 text-2xl font-bold tracking-tight">Friends</h1>
        <FriendsView />
      </main>
    </>
  );
}

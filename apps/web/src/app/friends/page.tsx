import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { FriendsView } from "@/features/social/components/friends-view";

export const metadata: Metadata = { title: "Friends", robots: { index: false } };

export default function FriendsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <h1 className="mb-6 text-2xl font-bold tracking-tight">Friends</h1>
          <FriendsView />
        </div>
      </main>
    </>
  );
}

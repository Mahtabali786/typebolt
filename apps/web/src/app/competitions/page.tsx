import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ContestsView } from "@/features/contests/components/contests-view";

export const metadata: Metadata = {
  title: "Typing competitions",
  description:
    "Open typing competitions that run for a day: everyone types the same text, your best result counts and the fastest typist wins. Start one and share the link.",
};

export default function CompetitionsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <ContestsView />
        </div>
      </main>
    </>
  );
}

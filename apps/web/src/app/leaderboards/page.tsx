import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { LeaderboardView } from "@/features/leaderboards/components/leaderboard-view";
import { pageMetadata } from "@/features/seo/metadata";

export const metadata = pageMetadata({
  path: "/leaderboards",
  title: "Typing leaderboard: the fastest verified typists",
  description:
    "See the fastest verified typists on TypeBolt, by test length, language and period. Take a typing test while signed in and your best result joins the list.",
});

export default function LeaderboardsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <LeaderboardView />
      </main>
      <SiteFooter />
    </>
  );
}

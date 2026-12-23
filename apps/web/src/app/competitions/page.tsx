import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ContestsView } from "@/features/contests/components/contests-view";
import { pageMetadata } from "@/features/seo/metadata";

export const metadata = pageMetadata({
  path: "/competitions",
  title: "Typing competition: join one online or start your own",
  description:
    "Online typing competitions that run for a day: everyone types the same text, your best result counts and the fastest typist wins. Start one and share the link.",
});

export default function CompetitionsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <ContestsView />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

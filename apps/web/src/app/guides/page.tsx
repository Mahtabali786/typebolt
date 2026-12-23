import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { guideCover } from "@/features/seo/components/guide-covers";
import { JsonLd } from "@/features/seo/components/json-ld";
import { GUIDES } from "@/features/seo/guides";
import { WPM_CALCULATOR } from "@/features/seo/landing-pages";
import { breadcrumbs, pageMetadata } from "@/features/seo/metadata";

export const metadata = pageMetadata({
  path: "/guides",
  title: "Typing guides: speed, accuracy and WPM",
  description:
    "Short, practical guides to typing: learn touch typing, type faster, make fewer mistakes, and see what counts as a good speed by age, job and world record.",
});

export default function GuidesPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <h1 className="text-3xl font-bold tracking-tight">Typing guides</h1>
        <p className="mt-2 max-w-2xl text-pretty text-fg-muted">
          One question each, with the sources linked and a test to try the advice on.
        </p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...GUIDES, WPM_CALCULATOR].map((page) => (
            <li key={page.path}>
              <Link
                href={page.path}
                className="block h-full overflow-hidden rounded-lg border border-border hover:border-accent"
              >
                <div className="border-b border-border bg-surface py-5">
                  {guideCover(page.path, { className: "mx-auto h-32 w-auto" })}
                </div>
                <div className="p-5">
                  <h2 className="text-lg font-semibold tracking-tight">{page.linkLabel}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-fg-muted">{page.description}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
      <JsonLd
        data={breadcrumbs([
          { name: "Home", path: "/" },
          { name: "Typing guides", path: "/guides" },
        ])}
      />
    </>
  );
}

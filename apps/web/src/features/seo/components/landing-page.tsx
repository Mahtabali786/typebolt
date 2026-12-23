import Link from "next/link";
import type { ReactNode } from "react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TestAmbient } from "@/features/appearance/components/test-ambient";
import { PreviewText } from "@/features/typing/components/preview-text";
import { TypingTestClient } from "@/features/typing/components/typing-test-client";
import { SITE_NAME } from "@/lib/site";

import { landingPage, type LandingPage } from "../landing-pages";
import { breadcrumbs, longDate } from "../metadata";
import { guideCover } from "./guide-covers";
import { JsonLd } from "./json-ld";
import { PageSections } from "./page-sections";

interface Props {
  page: LandingPage;
  /** Parent pages for the breadcrumb trail (the home page is always first). */
  parents?: readonly { name: string; path: string }[];
  /** Extra structured data, such as a guide's Article. */
  structuredData?: Record<string, unknown>;
  /** A tool shown before the explanatory sections (the WPM calculator). */
  above?: ReactNode;
  /** Content rendered after the explanatory sections. */
  children?: ReactNode;
}

/**
 * A public landing page: the page's test (when it has one), heading, explanatory content and
 * links to related pages. A server component; only the test itself runs in the browser.
 */
export function LandingPageView({ page, parents = [], structuredData, above, children }: Props) {
  const trail = [{ name: "Home", path: "/" }, ...parents, { name: page.heading, path: page.path }];
  const related = page.related
    .map((path) => landingPage(path))
    .filter((item): item is LandingPage => item !== undefined);

  const { preset } = page;
  // A test page is its test: that fills the first screen, like the home page, and the title and
  // article start below it. A guide is read first, so its test comes after the introduction.
  const testFirst = preset !== undefined && !page.published;
  const test = preset !== undefined && (
    <TypingTestClient page={testFirst} {...(preset && { preset })}>
      <PreviewText {...(preset && { preset })} />
    </TypingTestClient>
  );

  return (
    <>
      <div className="tt-chrome">
        <SiteHeader />
      </div>
      <main className="overflow-x-clip">
        {testFirst && (
          <section
            aria-label="Test"
            // The first screen, less the header.
            className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-page flex-col page-x pt-8 pb-12 sm:pt-12 short:pt-9 short:pb-6"
          >
            <TestAmbient />
            {test}
          </section>
        )}
        <div
          className={
            testFirst
              ? "tt-chrome border-t border-border transition-opacity duration-300 typing:opacity-0"
              : undefined
          }
        >
          <div className="mx-auto w-full max-w-page page-x pt-10 pb-24">
            <nav aria-label="Breadcrumb" className="text-xs text-fg-muted">
              <ol className="flex flex-wrap gap-1">
                {trail.map((item, index) => (
                  <li key={item.path} className="flex gap-1">
                    {index > 0 && <span aria-hidden>/</span>}
                    {index === trail.length - 1 ? (
                      <span aria-current="page">{item.name}</span>
                    ) : (
                      <Link href={item.path} className="hover:text-fg">
                        {item.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </nav>

            <header className="mt-4 mb-8 flex items-center justify-between gap-10">
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-balance">{page.heading}</h1>
                <p className="mt-2 max-w-2xl text-pretty text-fg-muted">{page.intro}</p>
                {page.published && (
                  <p className="mt-3 text-xs text-fg-muted">
                    By {SITE_NAME} · Updated{" "}
                    <time dateTime={page.updated}>{longDate(page.updated)}</time>
                  </p>
                )}
              </div>
              {page.published &&
                guideCover(page.path, { className: "hidden h-auto w-72 shrink-0 md:block" })}
            </header>

            {!testFirst && test && (
              <section aria-label="Test" className="mb-16">
                {test}
              </section>
            )}

            <div className="max-w-2xl space-y-10">
              {above}
              <PageSections sections={page.sections} />
              {children}
            </div>

            {related.length > 0 && (
              <nav aria-labelledby="related-heading" className="mt-16 border-t border-border pt-8">
                <h2 id="related-heading" className="text-sm font-semibold">
                  Related
                </h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {related.map((item) => (
                    <li key={item.path}>
                      <Link
                        href={item.path}
                        className="block rounded-lg border border-border p-4 hover:bg-surface-muted"
                      >
                        <span className="font-medium">{item.linkLabel}</span>
                        <span className="mt-1 block text-sm text-fg-muted">{item.description}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
      <JsonLd data={breadcrumbs(trail)} />
      {structuredData && <JsonLd data={structuredData} />}
    </>
  );
}

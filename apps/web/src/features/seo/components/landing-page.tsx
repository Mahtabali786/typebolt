import Link from "next/link";
import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site-header";
import { TypingTestClient } from "@/features/typing/components/typing-test-client";

import { landingPage, type LandingPage } from "../landing-pages";
import { breadcrumbs } from "../metadata";
import { JsonLd } from "./json-ld";

interface Props {
  page: LandingPage;
  /** Parent pages for the breadcrumb trail (the home page is always first). */
  parents?: readonly { name: string; path: string }[];
  /** Extra structured data, such as the WebApplication description on the hub. */
  structuredData?: Record<string, unknown>;
  /** Content rendered after the explanatory sections (e.g. the course list). */
  children?: ReactNode;
}

/**
 * A public landing page: heading, the page's test (when it has one), explanatory content
 * and links to related pages. A server component; only the test itself runs in the browser.
 */
export function LandingPageView({ page, parents = [], structuredData, children }: Props) {
  const trail = [{ name: "Home", path: "/" }, ...parents, { name: page.heading, path: page.path }];
  const related = page.related
    .map((path) => landingPage(path))
    .filter((item): item is LandingPage => item !== undefined);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-4 pt-8 pb-24 sm:px-6 lg:px-8">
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

        <header className="mt-4 mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-balance">{page.heading}</h1>
          <p className="mt-2 max-w-2xl text-pretty text-fg-muted">{page.intro}</p>
        </header>

        {page.preset !== undefined && (
          <section aria-label="Test" className="mb-16">
            <TypingTestClient {...(page.preset && { preset: page.preset })} />
          </section>
        )}

        <div className="max-w-2xl space-y-10">
          {page.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-xl font-semibold tracking-tight">{section.heading}</h2>
              {section.paragraphs.map((text) => (
                <p key={text.slice(0, 40)} className="mt-3 leading-relaxed text-fg-muted">
                  {text}
                </p>
              ))}
              {section.points && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-fg-muted">
                  {section.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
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
      </main>
      <JsonLd data={breadcrumbs(trail)} />
      {structuredData && <JsonLd data={structuredData} />}
    </>
  );
}

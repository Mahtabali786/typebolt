import type { LandingPage } from "../landing-pages";
import { longDate } from "../metadata";
import { sectionId } from "./page-sections";

/** A long page's date and its sections as links, so a reader can go straight to one. */
export function PageContents({ page }: { page: LandingPage }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <p className="text-sm text-fg-muted">
        Last updated <time dateTime={page.updated}>{longDate(page.updated)}</time>
      </p>
      <nav aria-labelledby="contents-heading" className="mt-4">
        <h2 id="contents-heading" className="text-sm font-semibold">
          On this page
        </h2>
        <ul className="mt-2 grid gap-x-6 text-sm text-fg-muted sm:grid-cols-2">
          {page.sections.map(({ heading }) => (
            <li key={heading}>
              <a href={`#${sectionId(heading)}`} className="inline-block py-1 hover:text-accent">
                {heading}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

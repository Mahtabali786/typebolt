# Search, landing pages and metadata

TypeBolt's public pages are built to be useful on their own, not to target keyword
variants: each test page opens a different, working test and explains what that test
measures, how to read the result and how to improve. Each guide answers one question.

Which page targets which search, with the figures behind it, is in
`seo-research/phase-2/keyword-map.md`. One primary keyword group per page: before adding a
page, check that no existing one already answers the same search.

| Part | Where |
| --- | --- |
| Test pages, practice page, calculator copy | `apps/web/src/features/seo/landing-pages.ts` |
| Guides | `apps/web/src/features/seo/guides.ts`, `guides-technique.ts`, `guides-speed.ts` |
| Guide pictures: drawings in the text, one cover per guide | `features/seo/components/guide-figure.tsx`, `keyboard-figure.tsx`, `guide-covers.tsx` |
| Layout (server components) | `features/seo/components/landing-page.tsx`, `page-sections.tsx` |
| Metadata and structured data helpers | `features/seo/metadata.ts`, `components/json-ld.tsx` |
| Links to the public pages (guides: the main ones and the index) | `components/site-footer.tsx` |
| Sitemap, robots, share images | `app/sitemap.ts`, `app/robots.ts`, `app/opengraph-image.tsx`, `app/guides/[slug]/opengraph-image.tsx`, `app/r/[attemptId]/opengraph-image.tsx` |
| Redirects, response headers | `apps/web/next.config.ts` |

## URL structure

| Path | Page | Opens with |
| --- | --- | --- |
| `/` | The main test; how it works sits below the first screen | The visitor's last setup |
| `/typing-test/1-minute`, `/5-minute`, `/10-minute`, `/15-minute` | Benchmark, sustained speed, endurance, stamina | 60 / 300 / 600 / 900 s |
| `/typing-test/english` | Easy English words, then real sentences | 1 minute, easy words |
| `/typing-test/no-punctuation` | Lowercase words, no countdown | 50 words |
| `/typing-test/accuracy` | Backspace switched off | 60 s, No Backspace |
| `/typing-test/custom-text` | The visitor's own text | Custom |
| `/typing-test/numbers` | The number row | Words with numbers |
| `/typing-test/numeric-keypad` | 10-key data entry | Keypad set |
| `/typing-test/code` | TypeScript, Python, Go | Code |
| `/typing-test/job` | Employment tests | 5 min, punctuation and capitals |
| `/typing-test/urdu` | Right-to-left Urdu | Urdu words |
| `/typing-practice` | How targeted practice works | 50 words |
| `/wpm-calculator` | WPM, CPM and KPH from a count and a time | — |
| `/guides`, `/guides/<slug>` | The guides | — |
| `/race`, `/competitions`, `/challenges`, `/leaderboards` | Live pages with their explanation below | — |

Paths are lowercase and hyphenated; unknown `/typing-test/*` and `/guides/*` paths are 404s
(`dynamicParams = false`). Retired paths (`/typing-test`, `/test`, `/exams`, `/academy`,
`/typing-lessons`, `/tournaments`) redirect once, permanently, to the closest page. Never
rename a path without adding its redirect there.

## Adding or changing a page

1. Add the page to `TEST_VARIANTS` or `GUIDES`. It then appears in the sitemap by itself.
   A guide also needs a cover (`guide-covers.tsx`), used on its page, its card and its
   sharing image, and at least one `figure` in its sections.
2. Link to it from the text of a related page, written `[text](/path)`. Add a test page to
   the footer's list; the footer names only the main guides, and `/guides` lists them all.
3. When a page's content changes, set its `updated` date by hand. It is the sitemap's
   `lastmod`, so it must not move on a rebuild.
4. State facts only with a linked source or from how the test itself works. Never invent
   averages, user counts, ratings or employers' requirements.

`landing-pages.test.ts` enforces unique titles, descriptions and headings, length limits, a
minimum of explanatory text, links that resolve and valid presets. `e2e/tests/seo.spec.ts`
checks that every sitemap URL answers 200 with its own canonical URL, title and single h1.

## Metadata

- **Every public page uses `pageMetadata`**, which sets the title, description, canonical
  URL, Open Graph and Twitter card together.
- **The site's address** comes from `NEXT_PUBLIC_SITE_URL`, at build time. On Vercel it falls
  back to the project's production domain, when system environment variables are exposed.
  Anywhere else an unset value means canonical URLs on `localhost`, so always set it.
- **Structured data** only where it describes the page: `Organization` and `WebSite` on the
  home page, `WebApplication` for the test and the calculator, `BreadcrumbList` on pages with
  breadcrumbs and `Article` on guides (the author is the site). No ratings, reviews or FAQ
  markup.

## What is indexed

| Pages | Rule |
| --- | --- |
| Everything in the sitemap | Indexed |
| Sign-in, sign-up, settings, `/practice`, `/achievements`, rooms, competitions by code, profiles, shared results | `noindex` |
| `/analytics`, `/friends`, `/settings`, `/race/history`, `/race/results` | Redirect visitors to the sign-in page, which is `noindex` |
| `/admin`, the API | Blocked in `robots.txt` |

`noindex` pages are deliberately not blocked in `robots.txt`: a crawler has to fetch a page to
see the rule. The public lists that the live pages load are allowed, so that Google can render
those pages; API answers carry `X-Robots-Tag: noindex`.

## Analytics

Off by default. To turn it on, set `NEXT_PUBLIC_GA_ID` to a Google Analytics 4 measurement
id (`G-…`, public by design) and rebuild. The Content-Security-Policy then also allows
Google's analytics hosts.

| Event | When | Details sent |
| --- | --- | --- |
| `typing_test_started` | First keystroke of a test | mode, seconds, language |
| `typing_test_completed` | A result is shown | mode, seconds, language |
| `sign_up` | An account is created with email (not through Google, GitHub or Microsoft) | method |
| `race_created` | A room is created | language |
| `race_joined` | A race is joined, once per room and visit | quick, link or ghost |
| `result_shared` | A result is copied, or a public link is made | link or text |

Nothing sent identifies a person: addresses are reduced to the kind of page (`/u/:user`,
`/race/:room`), and no names, codes or typed text are included. Advertising storage is always
denied; analytics cookies are denied in the EEA, the UK and Switzerland, where they need
consent. In the GA4 property, switch off "Page changes based on browser history events" under
Enhanced measurement, or page views are counted twice and with full addresses. Publish a
privacy policy that mentions analytics before turning it on.

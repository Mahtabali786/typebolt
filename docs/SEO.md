# Search, landing pages and metadata

TypingLab's public pages are built to be useful on their own, not to target keyword
variants: each landing page opens a different, working test and explains what that test
measures, how to read the result and how to improve.

| Part | Where |
| --- | --- |
| Landing page content | `apps/web/src/features/seo/landing-pages.ts` |
| Layout (server component) | `apps/web/src/features/seo/components/landing-page.tsx` |
| Metadata helpers, JSON-LD | `apps/web/src/features/seo/metadata.ts`, `components/json-ld.tsx` |
| Routes | `app/typing-test`, `app/typing-test/[variant]`, `app/typing-practice`, `app/typing-lessons` |
| Sitemap, robots, share image | `app/sitemap.ts`, `app/robots.ts`, `app/opengraph-image.tsx` |

## URL structure

| Path | Page | Opens with |
| --- | --- | --- |
| `/typing-test` | The main test (also the everyday test page; `/test` redirects here) | The visitor's last setup |
| `/typing-test/1-minute`, `/5-minute`, `/10-minute` | Benchmark, sustained speed, endurance | 60 s / 300 s / 600 s |
| `/typing-test/english` | Real sentences with punctuation | Paragraph |
| `/typing-test/numbers` | The number row | Words with numbers |
| `/typing-test/numeric-keypad` | 10-key data entry | Keypad set |
| `/typing-test/code` | TypeScript, Python, Go | Code |
| `/typing-test/job` | Employment tests | 5 min, punctuation and capitals |
| `/typing-test/urdu` | Specialised language (RTL) | Urdu words |
| `/typing-practice` | How targeted practice works | 50 words |
| `/typing-lessons` | The academy curriculum, with the live course list | — |

Paths are lowercase and hyphenated; unknown `/typing-test/*` paths are 404s
(`dynamicParams = false`). All landing pages are statically generated; the lessons page and
the sitemap revalidate hourly to pick up new courses and exams.

## Metadata

- **Titles and descriptions** are unique per page. `landing-pages.test.ts` enforces this,
  along with length limits, a minimum amount of explanatory text (no thin pages), internal
  links that resolve, and valid test presets.
- **Canonical URLs** on every indexable page. `metadataBase` comes from
  `NEXT_PUBLIC_SITE_URL`.
- **Open Graph and Twitter cards**, with a generated 1200×630 image. Metadata merging is
  shallow, so pages that set `openGraph` name the image again (`SHARE_IMAGE`).
- **Structured data** only where it describes the page: `WebApplication` for the free test
  on `/typing-test`, and `BreadcrumbList` on landing pages. No FAQ or review markup.
- **Not indexed:** sign-in and account pages, admin, public profiles (user-generated and
  personal) and shared results (`noindex`). `robots.txt` also keeps crawlers out of
  account, admin, race and API paths.

## Internal linking

The header links to `/typing-test`, the home page lists every test and training page, the
hub lists every variant, each landing page links to related pages and its breadcrumb
trail, and the lessons page links to every course.

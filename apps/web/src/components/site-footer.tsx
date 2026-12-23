import Link from "next/link";

import { landingPage } from "@/features/seo/landing-pages";
import { cx } from "@/lib/cx";
import { SITE_NAME, SOCIAL_LINKS } from "@/lib/site";

import { Icon, type IconName } from "./icon";
import { BrandLockup } from "./logo";
import { SchemeSwitch } from "./scheme-switch";

/** A landing page by path (its own link label), or a page that isn't one, with a label. */
type FooterLink = string | { href: string; label: string };

const GROUPS: readonly {
  title: string;
  icon: IconName;
  links: readonly FooterLink[];
  /** Drawn as pills rather than a plain list. */
  pills?: true;
}[] = [
  {
    title: "Typing tests",
    icon: "keyboard",
    links: [
      "/",
      "/typing-test/1-minute",
      "/typing-test/5-minute",
      "/typing-test/10-minute",
      "/typing-test/15-minute",
    ],
  },
  {
    title: "Kinds of test",
    icon: "cap",
    links: [
      "/typing-test/english",
      "/typing-test/no-punctuation",
      "/typing-test/accuracy",
      "/typing-test/custom-text",
      "/typing-test/code",
      "/typing-test/numbers",
      "/typing-test/numeric-keypad",
      "/typing-test/job",
      "/typing-test/urdu",
    ],
  },
  {
    title: "Practise and compete",
    icon: "trophy",
    links: [
      "/typing-practice",
      { href: "/race", label: "Typing races" },
      { href: "/competitions", label: "Typing competitions" },
      { href: "/challenges", label: "Typing challenges" },
      { href: "/leaderboards", label: "Leaderboards" },
    ],
  },
  {
    title: "Learn",
    icon: "book",
    pills: true,
    links: [
      "/guides/good-typing-speed",
      "/guides/how-to-type-faster",
      "/guides/improve-typing-accuracy",
      "/guides/learn-touch-typing",
      "/wpm-calculator",
      { href: "/guides", label: "All guides" },
    ],
  },
];

const SITE_LINKS = [
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
] as const;

const NETWORK_LABEL = { discord: "Discord", x: "X", youtube: "YouTube", github: "GitHub" } as const;

const SOCIAL_CLASS =
  "flex size-10 items-center justify-center rounded-full border border-border bg-surface text-fg-muted";

/**
 * The public pages' footer: the brand, the main pages one click from every other, and
 * the pages about the site itself. Plain links in the theme's own colours, never prefetched,
 * so it costs a page nothing to carry.
 */
export function SiteFooter() {
  return (
    <footer className="tt-chrome border-t border-border">
      <div className="mx-auto grid w-full max-w-page gap-x-12 gap-y-10 page-x py-12 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <div className="flex flex-col items-start gap-2 lg:border-e lg:border-border lg:pe-8">
          <Link href="/" prefetch={false} aria-label={`${SITE_NAME} home`}>
            <BrandLockup className="text-3xl" />
          </Link>
          <p className="text-sm text-fg-muted">Type. Improve. Compete.</p>
          <ul className="mt-5 flex gap-2">
            {SOCIAL_LINKS.map(({ network, href }) => (
              <li key={network}>
                {href ? (
                  <a
                    href={href}
                    rel="me noopener"
                    aria-label={`${SITE_NAME} on ${NETWORK_LABEL[network]}`}
                    className={cx(SOCIAL_CLASS, "hover:border-accent hover:text-accent")}
                  >
                    <Icon name={network} />
                  </a>
                ) : (
                  <span
                    role="img"
                    aria-label={`${NETWORK_LABEL[network]}: coming soon`}
                    title={`${NETWORK_LABEL[network]}: coming soon`}
                    className={SOCIAL_CLASS}
                  >
                    <Icon name={network} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <nav
          aria-label="All pages"
          className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[repeat(4,auto)] md:justify-between"
        >
          {GROUPS.map((group) => (
            <div key={group.title}>
              <p className="flex items-center gap-2.5 text-sm font-semibold">
                <Icon name={group.icon} className="size-5 shrink-0 text-accent" />
                {group.title}
              </p>
              <ul
                className={cx(
                  "mt-4 flex flex-col text-sm text-fg-muted",
                  group.pills ? "items-start gap-2" : "gap-1",
                )}
              >
                {group.links.map((link) => {
                  const { href, label } =
                    typeof link === "string"
                      ? { href: link, label: landingPage(link)?.linkLabel ?? link }
                      : link;
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        prefetch={false}
                        className={
                          group.pills
                            ? "inline-block rounded-2xl border border-border bg-surface px-3 py-1 hover:border-accent hover:text-fg"
                            : "inline-block py-1 hover:text-fg"
                        }
                      >
                        {label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-page flex-wrap items-center justify-between gap-x-8 gap-y-4 page-x py-5 text-sm text-fg-muted">
          <p>
            © {new Date().getFullYear()} <span className="text-accent">{SITE_NAME}</span>. All
            rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <nav aria-label={`About ${SITE_NAME}`}>
              <ul className="flex flex-wrap gap-x-6 gap-y-1">
                {SITE_LINKS.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} prefetch={false} className="inline-block py-1 hover:text-fg">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <SchemeSwitch />
          </div>
        </div>
      </div>
    </footer>
  );
}

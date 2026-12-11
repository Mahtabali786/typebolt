import Link from "next/link";

import { UserMenu } from "@/features/auth/components/user-menu";
import { VerifyEmailBanner } from "@/features/auth/components/verify-email-banner";
import { AnnouncementBanner } from "@/features/system/components/announcement-banner";

import { HeaderSettings } from "./header-settings";
import { HEADER_TOOLBAR_ID } from "./header-toolbar";
import { Logo } from "./logo";

export function SiteHeader() {
  return (
    <div>
      <header className="mx-auto flex h-16 w-full max-w-page items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Logo />
          <nav aria-label="Main" className="hidden sm:block">
            <Link
              href="/"
              className="rounded-md px-2 py-1 text-sm whitespace-nowrap text-fg-muted hover:bg-surface-muted hover:text-fg"
            >
              Typing test
            </Link>
            <Link
              href="/academy"
              className="rounded-md px-2 py-1 text-sm whitespace-nowrap text-fg-muted hover:bg-surface-muted hover:text-fg"
            >
              Academy
            </Link>
            <Link
              href="/exams"
              className="rounded-md px-2 py-1 text-sm whitespace-nowrap text-fg-muted hover:bg-surface-muted hover:text-fg"
            >
              Exams
            </Link>
            <Link
              href="/race"
              className="rounded-md px-2 py-1 text-sm whitespace-nowrap text-fg-muted hover:bg-surface-muted hover:text-fg"
            >
              Race
            </Link>
            <Link
              href="/competitions"
              className="rounded-md px-2 py-1 text-sm whitespace-nowrap text-fg-muted hover:bg-surface-muted hover:text-fg"
            >
              Competitions
            </Link>
            <Link
              href="/leaderboards"
              className="rounded-md px-2 py-1 text-sm whitespace-nowrap text-fg-muted hover:bg-surface-muted hover:text-fg"
            >
              Leaderboards
            </Link>
            <Link
              href="/practice"
              className="rounded-md px-2 py-1 text-sm whitespace-nowrap text-fg-muted hover:bg-surface-muted hover:text-fg"
            >
              Practice
            </Link>
            <Link
              href="/analytics"
              className="rounded-md px-2 py-1 text-sm whitespace-nowrap text-fg-muted hover:bg-surface-muted hover:text-fg"
            >
              Analytics
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          {/* A page's own controls (the typing test's settings button), filled by a portal. */}
          <div id={HEADER_TOOLBAR_ID} className="peer flex items-center empty:hidden" />
          {/* Every other page: the same settings, from the header. */}
          <div className="hidden peer-empty:flex">
            <HeaderSettings />
          </div>
          <UserMenu />
        </div>
      </header>
      <AnnouncementBanner />
      <VerifyEmailBanner />
    </div>
  );
}

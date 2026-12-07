import Link from "next/link";

import { UserMenu } from "@/features/auth/components/user-menu";
import { VerifyEmailBanner } from "@/features/auth/components/verify-email-banner";
import { AnnouncementBanner } from "@/features/system/components/announcement-banner";

import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    // Fades out during a test when "hide interface while typing" is on.
    <div className="transition-opacity duration-300 typing:pointer-events-none typing:opacity-0">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-6">
          <Logo />
          <nav aria-label="Main" className="hidden sm:block">
            <Link
              href="/typing-test"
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
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <UserMenu />
        </div>
      </header>
      <AnnouncementBanner />
      <VerifyEmailBanner />
    </div>
  );
}

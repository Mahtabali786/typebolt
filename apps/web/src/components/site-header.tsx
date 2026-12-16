import { UserMenu } from "@/features/auth/components/user-menu";
import { VerifyEmailBanner } from "@/features/auth/components/verify-email-banner";
import { AnnouncementBanner } from "@/features/system/components/announcement-banner";

import { HeaderSettings } from "./header-settings";
import { HEADER_TOOLBAR_ID } from "./header-toolbar";
import { Logo } from "./logo";
import { SiteNav } from "./site-nav";

export function SiteHeader() {
  return (
    <div>
      <header className="mx-auto flex h-16 w-full max-w-page items-center justify-between gap-2 page-x sm:gap-4">
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-4 xl:gap-6">
          <Logo />
          <SiteNav />
        </div>
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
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

import { UserMenu } from "@/features/auth/components/user-menu";
import { VerifyEmailBanner } from "@/features/auth/components/verify-email-banner";

import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <>
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <Logo />
        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <UserMenu />
        </div>
      </header>
      <VerifyEmailBanner />
    </>
  );
}

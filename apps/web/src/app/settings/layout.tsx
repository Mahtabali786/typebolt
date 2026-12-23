import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site-header";
import { RequireAuth } from "@/features/auth/components/require-auth";
import { RestoreAllSettings } from "@/features/profile/components/restore-all-settings";
import { SettingsNav } from "@/features/profile/components/settings-nav";

export const metadata: Metadata = {
  title: { default: "Settings", template: "%s · Settings · TypeBolt" },
  robots: { index: false },
};

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <div className="mx-auto grid w-full max-w-page gap-8 page-x pt-10 pb-24 md:grid-cols-[13rem_1fr]">
        <aside>
          <SettingsNav />
          <RestoreAllSettings />
        </aside>
        {/* Forms stay at a comfortable reading width on wide screens. */}
        <main className="max-w-4xl min-w-0">
          <RequireAuth>{children}</RequireAuth>
        </main>
      </div>
    </>
  );
}

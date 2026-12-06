import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site-header";
import { RequireAuth } from "@/features/auth/components/require-auth";
import { SettingsNav } from "@/features/profile/components/settings-nav";

export const metadata: Metadata = {
  title: { default: "Settings", template: "%s · Settings · TypingLab" },
};

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-6 pt-8 pb-24 md:grid-cols-[13rem_1fr]">
        <aside>
          <SettingsNav />
        </aside>
        <main className="min-w-0">
          <RequireAuth>{children}</RequireAuth>
        </main>
      </div>
    </>
  );
}

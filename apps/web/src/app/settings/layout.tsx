import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site-header";
import { RequireAuth } from "@/features/auth/components/require-auth";
import { SettingsNav } from "@/features/profile/components/settings-nav";

export const metadata: Metadata = {
  title: { default: "Settings", template: "%s · Settings · TypeBolt" },
};

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <div className="mx-auto grid w-full max-w-page gap-8 px-4 pt-8 pb-24 sm:px-6 md:grid-cols-[13rem_1fr] lg:px-8">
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

import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ContentManager } from "@/features/content/components/content-manager";
import { RequireAdmin } from "@/features/content/components/require-admin";

export const metadata: Metadata = { title: "Content management", robots: { index: false } };

export default function AdminContentPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl px-6 pt-8 pb-24">
        <RequireAdmin>
          <ContentManager />
        </RequireAdmin>
      </main>
    </>
  );
}

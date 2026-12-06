import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { TypingTestClient } from "@/features/typing/components/typing-test-client";

export const metadata: Metadata = { title: "Typing test" };

export default function TestPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl px-6 pt-12 pb-24">
        <TypingTestClient />
      </main>
    </>
  );
}

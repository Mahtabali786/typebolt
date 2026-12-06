"use client";

import dynamic from "next/dynamic";

import { Spinner } from "@/components/ui/spinner";

/**
 * The test is interactive-only and its text is randomised per visit, so it renders in the
 * browser only: server-rendered words would never match the client's and cause a hydration
 * mismatch.
 */
export const TypingTestClient = dynamic(
  () => import("./typing-test").then((module) => module.TypingTest),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-64 items-center justify-center text-fg-muted">
        <Spinner className="mr-2" /> Preparing your test…
      </div>
    ),
  },
);

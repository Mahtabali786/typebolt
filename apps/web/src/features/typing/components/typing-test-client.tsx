"use client";

import type { TestSetup } from "@typinglab/shared";
import { useDeferredValue, useSyncExternalStore, type ReactNode } from "react";

import { TestPreview } from "./test-preview";
import { TypingTest } from "./typing-test";

const never = () => () => undefined;

/**
 * The test is interactive-only and its text is randomised per visit, so it renders in the
 * browser only: server-rendered words would never match the client's and cause a hydration
 * mismatch. Until then the page shows its preview (`children` is the preview's text), which
 * the test replaces in place. Its code is a normal import, not a lazy one, so it downloads
 * alongside the rest of the page instead of after it.
 */
export function TypingTestClient({
  preset,
  page = false,
  children,
}: {
  preset?: Partial<TestSetup>;
  page?: boolean;
  children?: ReactNode;
}) {
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  // On the first load the test is prepared in the background, without freezing the page.
  const ready = useDeferredValue(inBrowser);
  // Keyed by its preset: going from one landing page to another starts that page's test.
  if (ready)
    return <TypingTest key={JSON.stringify(preset)} {...(preset && { preset })} page={page} />;
  return (
    <TestPreview {...(preset && { preset })} page={page}>
      {children}
    </TestPreview>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";

import { KeyboardArt } from "@/components/keyboard-art";
import { Logo } from "@/components/logo";

/** Sign-in and account pages: useful to visitors, not to search results. */
export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Logo />
        <main className="flex flex-1 items-center justify-center py-12">{children}</main>
      </div>
      <aside className="hidden flex-col items-center justify-center gap-8 border-l border-border bg-surface-muted/50 p-12 lg:flex">
        <KeyboardArt />
        <div className="max-w-sm text-center">
          <p className="text-lg font-semibold">Your account keeps the map.</p>
          <p className="mt-2 text-sm text-fg-muted">
            Every test adds to your Grid Board, so practice gets sharper the more you type.
          </p>
        </div>
      </aside>
    </div>
  );
}

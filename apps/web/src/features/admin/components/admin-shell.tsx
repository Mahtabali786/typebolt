"use client";

import { isStaff } from "@typinglab/shared";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/features/auth/api";
import { RequireAuth } from "@/features/auth/components/require-auth";
import { cx } from "@/lib/cx";

import { activeSection, sectionsFor } from "../lib/nav";

/**
 * The admin area's own frame, separate from the player site: its own header, a section
 * menu filtered by role and no player navigation. It only hides what a role can't use;
 * every admin endpoint checks the role and permission on the server.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <StaffOnly>{children}</StaffOnly>
    </RequireAuth>
  );
}

function StaffOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  if (!user || !isStaff(user.role)) {
    return (
      <main className="mx-auto max-w-lg px-6 py-24 text-center">
        <h1 className="text-xl font-semibold">Staff only</h1>
        <p className="mt-2 text-sm text-fg-muted">
          This area is for moderators and administrators.{" "}
          <Link href="/" className="text-accent hover:underline">
            Back to TypingLab
          </Link>
        </p>
      </main>
    );
  }
  const sections = sectionsFor(user.role);
  const current = activeSection(pathname);
  const allowed = current !== undefined && sections.includes(current);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="rounded-md bg-fg px-2 py-0.5 text-xs font-semibold tracking-wide text-bg uppercase">
              Admin
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-fg-muted sm:inline">
              @{user.username} · {user.role.toLowerCase()}
            </span>
            <ThemeToggle />
            <Link href="/" className="text-fg-muted hover:text-fg">
              Exit admin
            </Link>
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-6 py-6 md:flex-row">
        <nav aria-label="Admin" className="md:w-48 md:shrink-0">
          <ul className="flex gap-1 overflow-x-auto md:flex-col">
            {sections.map((section) => (
              <li key={section.href}>
                <Link
                  href={section.href}
                  aria-current={section === current ? "page" : undefined}
                  className={cx(
                    "block rounded-lg px-3 py-2 text-sm whitespace-nowrap",
                    section === current
                      ? "bg-surface-muted font-medium text-fg"
                      : "text-fg-muted hover:bg-surface-muted hover:text-fg",
                  )}
                >
                  {section.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 flex-1">
          {allowed ? (
            children
          ) : (
            <p className="text-sm text-fg-muted">Your role doesn&apos;t include this section.</p>
          )}
        </main>
      </div>
    </div>
  );
}

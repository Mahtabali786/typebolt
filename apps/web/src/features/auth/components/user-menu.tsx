"use client";

import { isStaff, type AuthSession } from "@typinglab/shared";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { rememberSignedIn } from "@/lib/session-hint";

import { useAuth, useLogout } from "../api";

type SessionUser = NonNullable<AuthSession["user"]>;

/** Signed-in: avatar menu. Signed-out: sign-in links. */
export function UserMenu() {
  const { user, isLoading } = useAuth();

  // Remember the answer, so the next page load draws the right buttons in its first paint.
  useEffect(() => {
    if (!isLoading) rememberSignedIn(user !== null);
  }, [isLoading, user]);

  // Before the session check answers: the sign-in buttons straight away (in the server's
  // HTML, so they paint with the rest of the header), or, for someone who was signed in last
  // time, the avatar's placeholder. CSS picks one from <html data-signed-in>.
  if (isLoading) {
    return (
      <>
        <span
          className="tl-when-signed-in size-8 animate-pulse rounded-full bg-surface-muted"
          aria-hidden="true"
        />
        <SignInLinks className="tl-when-signed-out" />
      </>
    );
  }
  return user ? <AccountMenu user={user} /> : <SignInLinks />;
}

function SignInLinks({ className }: { className?: string }) {
  return (
    <div className={`flex items-center gap-1 ${className ?? ""}`}>
      {/* Under 400px only "Get started" fits; the sign-up page links to sign in. */}
      <ButtonLink
        href="/login"
        variant="ghost"
        className="hidden! h-8! rounded-md! px-3! min-[400px]:inline-flex!"
      >
        Sign in
      </ButtonLink>
      <ButtonLink href="/signup" className="h-8! rounded-md! px-3!">
        Get started
      </ButtonLink>
    </div>
  );
}

/** Marks a guest racer (no account yet). */
export function GuestBadge() {
  return (
    <span className="rounded border border-border px-1 py-px text-[9px] font-semibold tracking-wide text-fg-muted uppercase">
      Guest
    </span>
  );
}

function AccountMenu({ user }: { user: SessionUser }) {
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !container.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={container} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen((current) => !current);
        }}
        className="flex items-center gap-2 rounded-full p-0.5 pr-3 hover:bg-surface-muted"
      >
        <Avatar name={user.displayName} url={user.avatarUrl} size="sm" />
        <span className="hidden text-sm font-medium sm:inline">{user.displayName}</span>
        {user.isGuest && <GuestBadge />}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-56 rounded-xl border border-border bg-surface p-1.5 shadow-lg"
        >
          {user.isGuest ? (
            <div className="flex flex-col gap-2 px-2.5 py-2 text-xs text-fg-muted">
              <span>
                Racing as a guest, <span className="font-medium text-fg">{user.displayName}</span>.
                Create an account to keep your races and play ranked.
              </span>
              <ButtonLink href="/signup" className="h-8! w-full rounded-md!">
                Create account
              </ButtonLink>
            </div>
          ) : (
            <div className="px-2.5 py-2 text-xs text-fg-muted">
              Signed in as <span className="font-medium text-fg">@{user.username}</span>
            </div>
          )}
          {[
            { href: "/practice", label: "Practice" },
            { href: "/analytics", label: "Analytics" },
            { href: `/u/${user.username}`, label: "Public profile" },
            { href: "/friends", label: "Friends" },
            { href: "/achievements", label: "Achievements" },
            { href: "/settings/profile", label: "Edit profile" },
            { href: "/settings/account", label: "Account & security" },
            { href: "/settings/typing", label: "Settings" },
            ...(isStaff(user.role) ? [{ href: "/admin", label: "Admin" }] : []),
          ].map((item) => (
            <Link
              key={item.href}
              role="menuitem"
              href={item.href}
              onClick={() => {
                setOpen(false);
              }}
              className="block rounded-md px-2.5 py-2 text-sm hover:bg-surface-muted"
            >
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            role="menuitem"
            disabled={logout.isPending}
            onClick={async () => {
              // Sign-out always clears local state (even if the request fails), then goes home;
              // protected pages skip their sign-in redirect while it is in progress.
              await logout.mutateAsync().catch(() => undefined);
              rememberSignedIn(false);
              // Full load: discards every in-memory trace of the account, then shows home.
              window.location.replace("/");
            }}
            className="block w-full rounded-md px-2.5 py-2 text-left text-sm text-error hover:bg-surface-muted"
          >
            {logout.isPending ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}

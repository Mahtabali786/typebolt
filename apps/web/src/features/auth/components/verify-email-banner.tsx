"use client";

import { useEffect, useState } from "react";

import { cx } from "@/lib/cx";

import { useAuth } from "../api";
import { ResendVerificationButtonInline } from "./resend-verification-inline";

/** New accounts aren't asked straight away: the reminder waits this long after sign-up. */
const ASK_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
/** Then it shows this long, once per browser session, and fades away by itself. */
const SHOW_FOR_MS = 30_000;
const SHOWN_KEY = "tb-verify-email-shown";
/**
 * When this page load started showing it (null: not yet), and whether it was closed. Kept
 * outside the component: moving between pages continues the same 30 seconds, and React
 * running the effect twice doesn't count as a second showing.
 */
let startedAt: number | null = null;
let closed = false;

/**
 * A light reminder to confirm the email address: only once the account is a week old, for
 * 30 seconds, once per browser session (closing it early also counts). Never for guests,
 * who have no real address.
 */
export function VerifyEmailBanner() {
  const { user } = useAuth();
  const [phase, setPhase] = useState<"hidden" | "shown" | "leaving">("hidden");
  const createdAt =
    user && !user.emailVerified && !user.isGuest && user.createdAt !== undefined
      ? Date.parse(user.createdAt)
      : null;

  useEffect(() => {
    if (createdAt === null || createdAt + ASK_AFTER_MS > Date.now()) return;
    if (closed) return;
    if (startedAt === null) {
      try {
        if (sessionStorage.getItem(SHOWN_KEY)) return;
        sessionStorage.setItem(SHOWN_KEY, "1");
      } catch {
        // Storage blocked: show it anyway, it still goes away by itself.
      }
      startedAt = Date.now();
    }
    const left = startedAt + SHOW_FOR_MS - Date.now();
    if (left <= 0) return;
    const show = window.setTimeout(() => {
      setPhase("shown");
    }, 0);
    const leave = window.setTimeout(() => {
      setPhase("leaving");
    }, left);
    const gone = window.setTimeout(() => {
      setPhase("hidden");
    }, left + 400);
    return () => {
      clearTimeout(show);
      clearTimeout(leave);
      clearTimeout(gone);
    };
  }, [createdAt]);

  if (createdAt === null || phase === "hidden") return null;
  return (
    <div
      role="status"
      className={cx(
        "border-y border-accent/20 bg-accent-soft transition-opacity duration-400",
        phase === "leaving" && "opacity-0",
      )}
    >
      <p className="mx-auto flex max-w-page flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2 text-sm sm:px-6 lg:px-8">
        Confirm your email to secure your account and enable password resets.
        <ResendVerificationButtonInline />
        <button
          type="button"
          aria-label="Close"
          onClick={() => {
            closed = true;
            setPhase("hidden");
          }}
          className="ms-auto rounded px-1.5 text-fg-muted hover:bg-surface-muted hover:text-fg"
        >
          ✕
        </button>
      </p>
    </div>
  );
}

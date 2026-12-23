/**
 * Product analytics: page views and a handful of named events, sent to Google Analytics 4.
 *
 * Off unless NEXT_PUBLIC_GA_ID is set at build time: no script is loaded and `track` does
 * nothing (docs/SEO.md, "Analytics"). What is sent never identifies a person: no names, ids,
 * room codes or typed text, and addresses are reduced to the kind of page (`privatePath`).
 */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";

interface Events {
  typing_test_started: { mode: string; seconds?: number; language: string };
  typing_test_completed: { mode: string; seconds?: number; language: string };
  sign_up: { method: "email" };
  race_created: { language: string };
  race_joined: { via: "quick" | "link" | "ghost" };
  result_shared: { via: "link" | "text" };
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function track<Name extends keyof Events>(name: Name, details: Events[Name]): void {
  if (!GA_ID || typeof window === "undefined") return;
  window.gtag?.("event", name, details);
}

const PERSONAL: readonly [RegExp, string][] = [
  [/^\/u\/.+/, "/u/:user"],
  [/^\/r\/.+/, "/r/:result"],
  [/^\/race\/results\/.+/, "/race/results/:race"],
  [/^\/race\/(?!history$|results).+/, "/race/:room"],
  [/^\/competitions\/.+/, "/competitions/:competition"],
  [/^\/admin(\/.*)?$/, "/admin"],
];

/** A page's address without anything that points at a person, a room or a result. */
export function privatePath(pathname: string): string {
  return PERSONAL.find(([pattern]) => pattern.test(pathname))?.[1] ?? pathname;
}

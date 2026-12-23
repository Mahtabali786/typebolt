"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { cx } from "@/lib/cx";

const LINKS = [
  { href: "/", label: "Typing test" },
  { href: "/race", label: "Race" },
  { href: "/competitions", label: "Competitions" },
  { href: "/practice", label: "Practice" },
  { href: "/leaderboards", label: "Leaderboards" },
  { href: "/analytics", label: "Analytics" },
] as const;

/** Whether a link is the section the visitor is in (the typing test only on its own page). */
function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

const PILL =
  "rounded-full text-sm whitespace-nowrap transition-[background-color,color,box-shadow] duration-200";
const ACTIVE = "bg-accent font-medium text-accent-fg shadow-[0_0_18px_-6px_var(--tl-accent)]";
const IDLE = "text-fg-muted hover:bg-surface-muted hover:text-fg";

/**
 * The main navigation: the section you are in is a filled pill in the theme's accent, the
 * others quiet until hovered. Wide screens show every section in a row; narrower ones (where
 * the row would not fit beside the logo and account buttons) a menu button that opens them
 * as a list.
 */
export function SiteNav() {
  const pathname = usePathname();
  // The page the menu was opened on: moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (value: boolean) => {
    setOpenOn(value ? pathname : null);
  };
  const menu = useRef<HTMLDivElement>(null);
  const current = LINKS.find((link) => isActive(pathname, link.href));

  // Close on a click outside and on Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpenOn(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenOn(null);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex xl:gap-1">
        {LINKS.map((link) => {
          const active = isActive(pathname, link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cx(PILL, "px-2.5 py-1.5 xl:px-3", active ? ACTIVE : IDLE)}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>

      <div ref={menu} className="relative lg:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => {
            setOpen(!open);
          }}
          aria-label={`Menu: ${current?.label ?? "sections"}`}
          className={cx(PILL, "flex items-center gap-2 px-2.5 py-1.5 sm:px-3", ACTIVE)}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d={open ? "M6 6l12 12M18 6 6 18" : "M4 7h16M4 12h16M4 17h16"} />
          </svg>
          {/* Phones show the icon alone, so the header never crowds the account buttons. */}
          <span className="hidden sm:inline">{current?.label ?? "Menu"}</span>
        </button>
        {open && (
          <nav
            id="site-menu"
            aria-label="Main"
            className="absolute left-0 z-30 mt-2 flex w-56 flex-col gap-1 rounded-2xl border border-border bg-surface p-2 shadow-lg"
          >
            {LINKS.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => {
                    setOpenOn(null);
                  }}
                  className={cx(PILL, "px-3.5 py-2", active ? ACTIVE : IDLE)}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </>
  );
}

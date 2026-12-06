import Link from "next/link";

import { APP_NAME } from "@typinglab/shared";

/** Grid mark from the design system: a 3×3 key grid with one accent key. */
export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <rect
          x="0.75"
          y="0.75"
          width="18.5"
          height="18.5"
          rx="4"
          className="fill-surface stroke-fg"
          strokeWidth="1.5"
        />
        <path d="M7 1v18M13 1v18M1 7h18M1 13h18" className="stroke-fg" strokeWidth="1.2" />
        <rect x="13" y="13" width="6" height="6" rx="1" className="fill-accent" />
      </svg>
      {APP_NAME}
    </Link>
  );
}

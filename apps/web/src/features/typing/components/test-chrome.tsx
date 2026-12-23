import type { ReactNode } from "react";

/* The small parts around a typing test, shared by the test and its preview (test-preview.tsx). */

export const GEAR = (
  <path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.7a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5L19.4 13ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" />
);
export const EXIT_FULLSCREEN =
  "M8 4h2v6H4V8h4V4Zm6 0h2v4h4v2h-6V4ZM4 14h6v6H8v-4H4v-2Zm10 0h6v2h-4v4h-2v-6Z";
export const FULLSCREEN =
  "M4 4h6v2H6v4H4V4Zm10 0h6v6h-2V6h-4V4ZM4 14h2v4h4v2H4v-6Zm14 0h2v6h-6v-2h4v-4Z";

export function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-8 items-center justify-center rounded-full bg-surface text-fg-muted shadow-sm ring-1 ring-border/60 transition-[color,transform] duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] hover:scale-110 hover:text-accent motion-reduce:transition-none"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-current">
        {children}
      </svg>
    </button>
  );
}

/** The visible words are the button's name (voice control users say what they see). */
export function PillButton({
  icon,
  hint,
  onClick,
  children,
}: {
  icon: string;
  hint: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={hint}
      onClick={onClick}
      className="rounded-full bg-surface px-4 py-2 text-xs font-medium text-fg-muted shadow-sm ring-1 ring-border/60 transition-[color,transform] duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] hover:scale-105 hover:text-fg active:scale-95 motion-reduce:transition-none"
    >
      <span aria-hidden="true">{icon} </span>
      {children}
    </button>
  );
}

export function ShortcutHints() {
  return (
    <p className="hidden text-center text-xs text-fg-muted transition-opacity md:block typing:opacity-0">
      <kbd className="rounded border border-border px-1">tab</kbd> new test ·{" "}
      <kbd className="rounded border border-border px-1">shift</kbd>+
      <kbd className="rounded border border-border px-1">tab</kbd> retry ·{" "}
      <kbd className="rounded border border-border px-1">esc</kbd> settings
    </p>
  );
}

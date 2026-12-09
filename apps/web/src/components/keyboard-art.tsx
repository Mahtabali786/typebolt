import { cx } from "@/lib/cx";

const ROWS = ["qwertyuiop", "asdfghjkl;", "zxcvbnm,./"] as const;
/** Each row's stagger, in keys (as on a real keyboard). */
const STAGGER = [0, 0.25, 0.75] as const;
/** Keys drawn as "learned" in the decorative board (the home-row focus of the course). */
const HIGHLIGHTED = new Set(["f", "j", "d", "k"]);
/** The home-row keys with a bump to find by touch. */
const BUMPS = new Set(["f", "j"]);

/** One key's width plus the gap after it, in rem (keys are 2.75rem, gaps 0.375rem). */
const PITCH = 3.125;

/** Static, decorative Grid Board used on marketing and auth screens. */
export function KeyboardArt() {
  return (
    <div
      aria-hidden="true"
      className="inline-flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4 shadow-sm"
    >
      {ROWS.map((row, rowIndex) => (
        <div
          key={row}
          className="flex gap-1.5"
          style={{ paddingLeft: `${String((STAGGER[rowIndex] ?? 0) * PITCH)}rem` }}
        >
          {Array.from(row, (key) => {
            const learned = HIGHLIGHTED.has(key);
            return (
              <span
                key={key}
                className={cx(
                  "relative flex size-11 items-center justify-center rounded-lg border text-sm font-medium uppercase select-none",
                  "border-b-[3px] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]",
                  learned
                    ? "border-transparent border-b-black/25 bg-accent text-accent-fg"
                    : "border-border bg-surface-muted text-fg",
                )}
              >
                {key}
                {BUMPS.has(key) && (
                  <span
                    className={cx(
                      "absolute bottom-1.5 h-0.5 w-2.5 rounded-full",
                      learned ? "bg-accent-fg/70" : "bg-fg-muted",
                    )}
                  />
                )}
              </span>
            );
          })}
        </div>
      ))}
      <div className="flex justify-center" style={{ paddingLeft: `${String(0.75 * PITCH)}rem` }}>
        <span className="h-11 w-60 rounded-lg border border-b-[3px] border-border bg-surface-muted" />
      </div>
    </div>
  );
}

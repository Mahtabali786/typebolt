import { cx } from "@/lib/cx";

const SIZES = {
  xs: "size-7 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-20 text-xl",
} as const;
const PIXELS = { xs: 28, sm: 32, md: 40, lg: 80 } as const;

/** Initials from a display name: "Maya Khan" → "MK". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts.at(-1)] : [parts[0]?.slice(0, 2)];
  return (
    letters
      .map((part) => part?.[0] ?? "")
      .join("")
      .toUpperCase() || "?"
  );
}

export function Avatar({
  name,
  url,
  size = "md",
}: {
  name: string;
  url: string | null;
  size?: keyof typeof SIZES;
}) {
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- avatars are small, already-sized user uploads.
      <img
        src={url}
        alt=""
        width={PIXELS[size]}
        height={PIXELS[size]}
        loading="lazy"
        decoding="async"
        className={cx("shrink-0 rounded-full object-cover", SIZES[size])}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent",
        SIZES[size],
      )}
    >
      {initials(name)}
    </span>
  );
}

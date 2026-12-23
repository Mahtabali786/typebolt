import { cx } from "@/lib/cx";

const SIZES = {
  "2xs": "size-6 text-[9px]",
  xs: "size-7 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-20 text-xl",
} as const;
const PIXELS = { "2xs": 24, xs: 28, sm: 32, md: 40, lg: 80 } as const;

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

/** A stable hue (0–359) for a name: the same person always gets the same colour. */
export function nameHue(name: string): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return hash % 360;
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
        // Photos saved before the crop step can be tall: keep the top, where the face is.
        src={url}
        alt=""
        width={PIXELS[size]}
        height={PIXELS[size]}
        loading="lazy"
        decoding="async"
        className={cx("shrink-0 rounded-full object-cover object-[50%_10%]", SIZES[size])}
      />
    );
  }
  // No photo: a colour of its own for each name, so players tell each other apart. OKLCH
  // keeps every hue at the same perceived lightness, so the white initials read equally
  // well on all of them (an HSL yellow or cyan is far lighter than an HSL blue).
  const hue = nameHue(name);
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
        SIZES[size],
      )}
      style={{
        backgroundImage: `linear-gradient(135deg, oklch(0.62 0.15 ${String(hue)}), oklch(0.48 0.16 ${String((hue + 35) % 360)}))`,
        textShadow: "0 1px 1px rgb(0 0 0 / 0.18)",
      }}
    >
      {initials(name)}
    </span>
  );
}

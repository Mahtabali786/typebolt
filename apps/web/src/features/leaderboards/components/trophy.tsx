import { useId } from "react";

const METAL = {
  1: ["var(--gold-1)", "var(--gold-2)", "var(--gold-3)"],
  2: ["var(--silver-1)", "var(--silver-2)", "var(--silver-3)"],
  3: ["var(--bronze-1)", "var(--bronze-2)", "var(--bronze-3)"],
} as const;

/** A cup in gold, silver or bronze; the winner's gets laurels. */
export function Trophy({ place, size = 96 }: { place: 1 | 2 | 3; size?: number }) {
  const id = useId().replaceAll(":", "");
  const [light, mid, dark] = METAL[place];
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className="lb-trophy" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.45" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {place === 1 && (
        <g fill={`url(#${id}m)`} opacity="0.95">
          {[0, 1, 2, 3, 4].map((leaf) => (
            <ellipse
              key={`l${String(leaf)}`}
              cx={22 - leaf * 0.6}
              cy={72 - leaf * 12}
              rx="5"
              ry="9"
              transform={`rotate(${String(-30 + leaf * 9)} ${String(22 - leaf * 0.6)} ${String(72 - leaf * 12)})`}
            />
          ))}
          {[0, 1, 2, 3, 4].map((leaf) => (
            <ellipse
              key={`r${String(leaf)}`}
              cx={98 + leaf * 0.6}
              cy={72 - leaf * 12}
              rx="5"
              ry="9"
              transform={`rotate(${String(30 - leaf * 9)} ${String(98 + leaf * 0.6)} ${String(72 - leaf * 12)})`}
            />
          ))}
        </g>
      )}
      {/* Handles. */}
      <path
        d="M36 30c-14 0-16 22 4 26M84 30c14 0 16 22-4 26"
        fill="none"
        stroke={`url(#${id}m)`}
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Bowl. */}
      <path d="M34 20h52v18c0 16-11.6 28-26 28S34 54 34 38z" fill={`url(#${id}m)`} />
      <path d="M34 20h52v5H34z" fill={dark} opacity="0.35" />
      <path d="M42 26v12c0 9 5 16 12 19" stroke={`url(#${id}s)`} strokeWidth="4" fill="none" />
      {/* Stem and base. */}
      <path d="M54 65h12l-2 14h-8z" fill={`url(#${id}m)`} />
      <rect x="44" y="79" width="32" height="7" rx="2" fill={`url(#${id}m)`} />
      <rect x="38" y="86" width="44" height="12" rx="3" fill={dark} />
      <rect x="38" y="86" width="44" height="3" rx="1.5" fill={light} opacity="0.6" />
      {/* Star emblem. */}
      <path
        d="m60 31 3 6.2 6.8 1-4.9 4.7 1.2 6.7L60 46.4l-6.1 3.2 1.2-6.7-4.9-4.7 6.8-1z"
        fill={light}
        opacity="0.85"
      />
    </svg>
  );
}

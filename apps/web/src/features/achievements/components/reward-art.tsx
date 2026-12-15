import type { AchievementGroup, RewardArt as Art, RewardGlyph } from "@typinglab/shared";
import { useId } from "react";

import { cx } from "@/lib/cx";

import { RADIANT, toneOf, type Tone } from "../lib/palette";
import { Glyph } from "./glyph";

/**
 * A reward's artwork, drawn in SVG on a 120×120 grid: its shape says what it is (badges
 * by discipline, trophy cups, ribboned medals, the crown), its material says how rare it is,
 * and its symbol and engraving say what it was for.
 */
export function RewardArt({
  art,
  group,
  locked = false,
  hidden = false,
  size = 96,
  className,
}: {
  art: Art;
  group: AchievementGroup | null;
  locked?: boolean;
  /** A secret reward not earned yet: a silhouette with a question mark. */
  hidden?: boolean;
  size?: number;
  className?: string;
}) {
  const id = useId().replaceAll(":", "");
  const tone = toneOf(art);
  const radiant = !locked && RADIANT.has(art.rarity);
  return (
    <span
      className={cx("rw-art", locked && "rw-locked", radiant && "rw-radiant", className)}
      data-rarity={art.rarity}
      style={{ width: size, height: size, ["--rw-glow" as string]: tone.glow }}
    >
      {radiant && <span aria-hidden="true" className="rw-rays" />}
      <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-m`} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor={tone.light} />
            <stop offset="0.45" stopColor={tone.base} />
            <stop offset="1" stopColor={tone.dark} />
          </linearGradient>
          <linearGradient id={`${id}-r`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={tone.dark} />
            <stop offset="0.5" stopColor={tone.light} />
            <stop offset="1" stopColor={tone.dark} />
          </linearGradient>
          <radialGradient id={`${id}-f`} cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor={tone.light} />
            <stop offset="0.6" stopColor={tone.base} />
            <stop offset="1" stopColor={tone.dark} />
          </radialGradient>
          <linearGradient id={`${id}-s`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${id}-c`}>
            <Body art={art} group={group} fill="#000" id={id} tone={tone} clip />
          </clipPath>
        </defs>
        <Body art={art} group={group} fill={`url(#${id}-m)`} id={id} tone={tone} />
        <Emblem art={art} group={group} hidden={hidden} tone={tone} />
        {!locked && (
          <g clipPath={`url(#${id}-c)`}>
            <rect
              className="rw-shine"
              x="-60"
              y="0"
              width="40"
              height="120"
              fill={`url(#${id}-s)`}
              transform="skewX(-18)"
            />
          </g>
        )}
      </svg>
      {locked && (
        <span aria-hidden="true" className="rw-lock">
          <svg viewBox="0 0 24 24" width="100%" height="100%">
            <rect x="5" y="10.5" width="14" height="10" rx="2.4" fill="currentColor" />
            <path
              d="M8 10.5V8a4 4 0 0 1 8 0v2.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            />
          </svg>
        </span>
      )}
    </span>
  );
}

/** Where the symbol and engraving sit, per shape. */
function layout(art: Art): { cx: number; cy: number; glyph: number; markY: number } {
  switch (art.kind) {
    case "trophy":
      return { cx: 60, cy: 40, glyph: 30, markY: 99 };
    case "medal":
      return { cx: 60, cy: 76, glyph: 30, markY: 98 };
    case "crown":
      return { cx: 60, cy: 82, glyph: 20, markY: 0 };
    case "badge":
      return { cx: 60, cy: art.mark ? 53 : 60, glyph: art.mark ? 36 : 44, markY: 86 };
  }
}

function Emblem({
  art,
  group,
  hidden,
  tone,
}: {
  art: Art;
  group: AchievementGroup | null;
  hidden: boolean;
  tone: Tone;
}) {
  const place = layout(art);
  const ink = art.kind === "badge" && group === "ranks" ? tone.light : "#fff";
  const glyph: RewardGlyph = art.glyph;
  if (art.kind === "crown") {
    return (
      <g>
        <circle cx="60" cy="82" r="11" fill="#fff" opacity="0.92" />
        <g transform="translate(50 72) scale(0.84)">
          <Glyph glyph="gem" color={tone.base} />
        </g>
      </g>
    );
  }
  return (
    <g>
      <g
        transform={`translate(${String(place.cx - place.glyph / 2)} ${String(place.cy - place.glyph / 2)}) scale(${String(place.glyph / 24)})`}
        style={{ filter: "drop-shadow(0 1.2px 0 rgba(0,0,0,.28))" }}
      >
        {hidden ? (
          <text x="12" y="19" textAnchor="middle" fontSize="20" fontWeight="800" fill={ink}>
            ?
          </text>
        ) : (
          <Glyph glyph={glyph} color={ink} />
        )}
      </g>
      {art.mark && !hidden && (
        <text
          x="60"
          y={place.markY}
          textAnchor="middle"
          fontSize={art.mark.length > 3 ? 12 : 14}
          fontWeight="800"
          letterSpacing="0.5"
          fill={art.kind === "trophy" ? tone.light : "#fff"}
          style={{ fontFamily: "var(--font-sans), system-ui, sans-serif" }}
          paintOrder="stroke"
          stroke="rgba(0,0,0,.35)"
          strokeWidth="2.2"
        >
          {art.mark}
        </text>
      )}
    </g>
  );
}

/** The silhouette and its trim. With `clip`, only the outline (for the shine's clip path). */
function Body({
  art,
  group,
  fill,
  id,
  tone,
  clip = false,
}: {
  art: Art;
  group: AchievementGroup | null;
  fill: string;
  id: string;
  tone: Tone;
  clip?: boolean;
}) {
  const rim = clip ? undefined : `url(#${id}-r)`;
  const face = clip ? fill : `url(#${id}-f)`;
  switch (art.kind) {
    case "trophy":
      return (
        <g>
          {!clip && (
            <path
              d="M33 22c-13 0-17 6-15 13s9 13 19 14M87 22c13 0 17 6 15 13s-9 13-19 14"
              fill="none"
              stroke={rim}
              strokeWidth="6"
              strokeLinecap="round"
            />
          )}
          <path
            d="M30 14h60v20c0 19-13 33-30 33S30 53 30 34z"
            fill={fill}
            stroke={clip ? undefined : tone.dark}
            strokeWidth="1.5"
          />
          <path d="M53 66h14l3 14H50z" fill={fill} />
          <rect x="40" y="80" width="40" height="7" rx="2.5" fill={clip ? fill : rim} />
          <rect x="33" y="87" width="54" height="22" rx="4" fill={clip ? fill : tone.dark} />
          {!clip && <rect x="37" y="90.5" width="46" height="15" rx="2.5" fill="rgba(0,0,0,.28)" />}
        </g>
      );
    case "medal":
      return (
        <g>
          {!clip && (
            <g>
              <path d="M38 4h17l12 40H50z" fill={tone.dark} />
              <path d="M65 4h17L70 44H53z" fill={tone.base} />
              <path d="M44 4h5l12 40h-5zM71 4h5L64 44h-5z" fill="rgba(255,255,255,.35)" />
            </g>
          )}
          <circle cx="60" cy="78" r="38" fill={clip ? fill : rim} />
          <circle cx="60" cy="78" r="31" fill={face} />
          {!clip && (
            <circle
              cx="60"
              cy="78"
              r="27"
              fill="none"
              stroke="rgba(255,255,255,.35)"
              strokeWidth="1.2"
              strokeDasharray="2 3"
            />
          )}
        </g>
      );
    case "crown":
      return (
        <g>
          {!clip && (
            <g fill={tone.dark} opacity="0.9">
              {Array.from({ length: 7 }, (_, index) => {
                const angle = 200 + index * 23;
                const x = 60 + Math.cos((angle * Math.PI) / 180) * 50;
                const y = 74 + Math.sin((angle * Math.PI) / 180) * -40;
                return (
                  <ellipse
                    key={index}
                    cx={x}
                    cy={y + 34}
                    rx="5"
                    ry="10"
                    transform={`rotate(${String(angle - 180)} ${String(x)} ${String(y + 34)})`}
                  />
                );
              })}
            </g>
          )}
          <path
            d="M14 44 36 64 60 18l24 46 22-20-8 56H22z"
            fill={fill}
            stroke={clip ? undefined : tone.dark}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="20" y="98" width="80" height="13" rx="4" fill={clip ? fill : rim} />
          {!clip && (
            <g>
              <circle cx="14" cy="42" r="6" fill={tone.light} />
              <circle cx="60" cy="16" r="7" fill={tone.light} />
              <circle cx="106" cy="42" r="6" fill={tone.light} />
              <circle cx="36" cy="104.5" r="3" fill="#fff" opacity="0.8" />
              <circle cx="84" cy="104.5" r="3" fill="#fff" opacity="0.8" />
            </g>
          )}
        </g>
      );
    case "badge":
      return <BadgeShape group={group} fill={fill} rim={rim} face={face} clip={clip} />;
  }
}

function BadgeShape({
  group,
  fill,
  rim,
  face,
  clip,
}: {
  group: AchievementGroup | null;
  fill: string;
  rim: string | undefined;
  face: string;
  clip: boolean;
}) {
  const both = (outer: string, inner: string) => (
    <g>
      <path d={outer} fill={clip ? fill : rim} />
      {!clip && <path d={inner} fill={face} />}
    </g>
  );
  switch (group) {
    case "accuracy": {
      // A cog-edged roundel.
      const teeth = Array.from({ length: 24 }, (_, index) => {
        const angle = (index / 24) * Math.PI * 2;
        const radius = index % 2 === 0 ? 54 : 49;
        return `${String(60 + Math.cos(angle) * radius)},${String(60 + Math.sin(angle) * radius)}`;
      }).join(" ");
      return (
        <g>
          <polygon points={teeth} fill={clip ? fill : rim} />
          {!clip && <circle cx="60" cy="60" r="42" fill={face} />}
        </g>
      );
    }
    case "consistency":
      return both("M60 4 108.5 32v56L60 116 11.5 88V32z", "M60 14 99.8 37v46L60 106 20.2 83V37z");
    case "milestones":
      return both(
        "M60 4c3 0 5 1 7 3l46 46c4 4 4 10 0 14l-46 46c-4 4-10 4-14 0L7 67c-4-4-4-10 0-14L53 7c2-2 4-3 7-3z",
        "M60 15 105 60 60 105 15 60z",
      );
    case "academy":
      return both(
        "M60 4 106 18v40c0 30-20 48-46 58C34 106 14 88 14 58V18z",
        "M60 13 97 24.5V58c0 24-15.5 39-37 48-21.5-9-37-24-37-48V24.5z",
      );
    case "ranks":
      return (
        <g>
          {!clip && (
            <g fill={rim}>
              <path d="M24 30 2 22l6 20-6 6 10 6-2 10 16-6z" />
              <path d="M96 30l22-8-6 20 6 6-10 6 2 10-16-6z" />
            </g>
          )}
          <path
            d="M60 4 100 16v44c0 26-17 43-40 56C37 103 20 86 20 60V16z"
            fill={clip ? fill : rim}
          />
          {!clip && (
            <path d="M60 13 92 22.5V60c0 21-13.5 35-32 46-18.5-11-32-25-32-46V22.5z" fill={face} />
          )}
        </g>
      );
    default:
      return both("M60 4 108.5 32v56L60 116 11.5 88V32z", "M60 14 99.8 37v46L60 106 20.2 83V37z");
  }
}

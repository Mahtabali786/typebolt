import type { Rarity, RewardGlyph } from "@typinglab/shared";
import { useId, type ReactNode } from "react";

import { RARITY_TONE } from "../lib/palette";
import { Glyph } from "./glyph";

/**
 * Drawn artwork for the collectibles: metal frame rings, emblem medallions and banner
 * scenes. Everything is SVG, so it stays crisp at every size and needs no image files.
 */

type Stops = readonly (readonly [offset: number, color: string])[];

function Gradient({
  id,
  stops,
  x1 = 0,
  y1 = 0,
  x2 = 1,
  y2 = 1,
}: {
  id: string;
  stops: Stops;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
}) {
  return (
    <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2}>
      {stops.map(([offset, color]) => (
        <stop key={offset} offset={offset} stopColor={color} />
      ))}
    </linearGradient>
  );
}

/** A small deterministic random sequence, so scattered details look the same every render. */
function scatter(count: number, seed: number): number[][] {
  let state = seed;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  return Array.from({ length: count }, () => [next(), next(), next()]);
}

// --- Metals ------------------------------------------------------------------------------

/** Polished metals: bands of light and shade, as a ring reflects its surroundings. */
const METALS = {
  steel: [
    [0, "#6b7078"],
    [0.3, "#c9ced4"],
    [0.48, "#f7f8fa"],
    [0.66, "#8d939b"],
    [0.85, "#dde1e5"],
    [1, "#62676f"],
  ],
  bronze: [
    [0, "#4a240c"],
    [0.25, "#b06a32"],
    [0.45, "#f6c896"],
    [0.65, "#8c4b1e"],
    [0.85, "#e3a46a"],
    [1, "#5a2c10"],
  ],
  silver: [
    [0, "#5d646e"],
    [0.25, "#c9d0d8"],
    [0.45, "#ffffff"],
    [0.65, "#9aa3ae"],
    [0.85, "#eef1f4"],
    [1, "#6d7580"],
  ],
  gold: [
    [0, "#7a5206"],
    [0.25, "#d9a521"],
    [0.45, "#fff3b0"],
    [0.65, "#c08a12"],
    [0.85, "#ffd967"],
    [1, "#8a5d08"],
  ],
  platinum: [
    [0, "#4d7f86"],
    [0.25, "#bfe9ea"],
    [0.45, "#ffffff"],
    [0.65, "#8fc9cc"],
    [0.85, "#e9fbfb"],
    [1, "#5b8f96"],
  ],
  prism: [
    [0, "#ff4f9a"],
    [0.2, "#f7a33a"],
    [0.38, "#fff2a8"],
    [0.55, "#3fd19a"],
    [0.72, "#3d8bfd"],
    [0.88, "#a45cf0"],
    [1, "#ff4f9a"],
  ],
  ember: [
    [0, "#4a0d00"],
    [0.25, "#c2340a"],
    [0.45, "#ffb347"],
    [0.6, "#ff6a1a"],
    [0.82, "#e0480f"],
    [1, "#5a1200"],
  ],
  aurora: [
    [0, "#145c4a"],
    [0.22, "#2fd0a8"],
    [0.42, "#b9fff2"],
    [0.62, "#4f7dff"],
    [0.82, "#b07cff"],
    [1, "#1d4f7a"],
  ],
} as const satisfies Record<string, Stops>;

type Metal = keyof typeof METALS;

const FRAME_METAL: Record<string, Metal> = {
  plain: "steel",
  bronze: "bronze",
  silver: "silver",
  gold: "gold",
  platinum: "platinum",
  prism: "prism",
  ember: "ember",
  aurora: "aurora",
  crown: "gold",
};

/** The rim metal of an emblem medallion, by rarity. */
const RARITY_METAL: Record<Rarity, Metal> = {
  common: "steel",
  uncommon: "bronze",
  rare: "silver",
  epic: "gold",
  legendary: "platinum",
  mythic: "prism",
};

// --- Frames ------------------------------------------------------------------------------

/** How thick a frame's ring is around an avatar of the given size. */
export function ringWidth(size: number): number {
  return Math.max(4, Math.round(size * 0.12));
}

/**
 * A frame ring drawn over an avatar: a polished metal band with bevelled edges and a
 * highlight across its top, plus each tier's ornament (gold engraving, platinum gems,
 * prismatic facets, flames, an aurora glow, a crown). Fills its parent, which is the
 * avatar's size plus a ring width on every side.
 */
export function FrameRing({ frame, size }: { frame: string; size: number }) {
  const uid = useId().replaceAll(":", "");
  const ring = ringWidth(size);
  const total = size + ring * 2;
  const c = total / 2;
  const inner = size / 2;
  const mid = inner + ring / 2;
  const outer = inner + ring;
  const metal = FRAME_METAL[frame] ?? "steel";
  const ids = {
    metal: `${uid}-metal`,
    shine: `${uid}-shine`,
    flame: `${uid}-flame`,
    gem: `${uid}-gem`,
    glow: `${uid}-glow`,
    blur: `${uid}-blur`,
  };
  const point = (radius: number, degrees: number) => {
    const angle = ((degrees - 90) * Math.PI) / 180;
    return { x: c + radius * Math.cos(angle), y: c + radius * Math.sin(angle) };
  };

  return (
    <svg
      viewBox={`0 0 ${String(total)} ${String(total)}`}
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      data-frame-art={frame}
      aria-hidden="true"
    >
      <defs>
        <Gradient id={ids.metal} stops={METALS[metal]} />
        <linearGradient id={ids.shine} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={ids.flame} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff4d00" />
          <stop offset="0.5" stopColor="#ff9a2e" />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0.2" />
        </linearGradient>
        <radialGradient id={ids.gem} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#a9f4ff" />
          <stop offset="1" stopColor="#2a8fb0" />
        </radialGradient>
        <radialGradient id={ids.glow}>
          <stop offset="0.7" stopColor="#41d1c6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#a45cf0" stopOpacity="0" />
        </radialGradient>
        <filter id={ids.blur} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={ring * 0.6} />
        </filter>
      </defs>

      {/* Glows behind the ring. */}
      {frame === "aurora" && (
        <circle
          cx={c}
          cy={c}
          r={outer + ring * 0.9}
          fill={`url(#${ids.glow})`}
          className="rw-frame-pulse"
        />
      )}
      {frame === "ember" && (
        <g className="rw-frame-flicker">
          {Array.from({ length: 14 }, (_, index) => {
            const degrees = (index * 360) / 14;
            const base = point(outer - ring * 0.2, degrees);
            const tip = point(outer + ring * (index % 2 === 0 ? 1.5 : 1.05), degrees + 7);
            const left = point(outer - ring * 0.2, degrees - 9);
            const right = point(outer - ring * 0.2, degrees + 9);
            return (
              <path
                key={degrees}
                d={`M${String(left.x)},${String(left.y)} Q${String(base.x)},${String(base.y)} ${String(tip.x)},${String(tip.y)} Q${String(base.x)},${String(base.y)} ${String(right.x)},${String(right.y)} Z`}
                fill={`url(#${ids.flame})`}
                opacity="0.9"
              />
            );
          })}
        </g>
      )}
      {(frame === "gold" || frame === "crown" || frame === "prism") && (
        <circle
          cx={c}
          cy={c}
          r={mid}
          fill="none"
          stroke={frame === "prism" ? "#ff8fd0" : "#f5c84a"}
          strokeWidth={ring}
          opacity="0.45"
          filter={`url(#${ids.blur})`}
        />
      )}

      {/* The band itself, with a dark edge on both sides for depth. */}
      <circle
        cx={c}
        cy={c}
        r={mid}
        fill="none"
        stroke={`url(#${ids.metal})`}
        strokeWidth={ring}
        className={frame === "prism" || frame === "aurora" ? "rw-frame-hue" : undefined}
      />
      <circle
        cx={c}
        cy={c}
        r={inner + 0.5}
        fill="none"
        stroke="rgb(0 0 0 / 0.35)"
        strokeWidth="1"
      />
      <circle
        cx={c}
        cy={c}
        r={outer - 0.5}
        fill="none"
        stroke="rgb(0 0 0 / 0.28)"
        strokeWidth="1"
      />

      {/* Engraving and facets. */}
      {(frame === "gold" || frame === "crown") &&
        Array.from({ length: 36 }, (_, index) => {
          const from = point(inner + ring * 0.28, index * 10);
          const to = point(outer - ring * 0.28, index * 10);
          return (
            <line
              key={index}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="#7a5206"
              strokeOpacity="0.35"
              strokeWidth={Math.max(0.6, ring * 0.09)}
            />
          );
        })}
      {frame === "prism" &&
        Array.from({ length: 16 }, (_, index) => {
          const from = point(inner, index * 22.5);
          const to = point(outer, index * 22.5 + 8);
          return (
            <line
              key={index}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="#fff"
              strokeOpacity="0.5"
              strokeWidth={Math.max(0.6, ring * 0.08)}
            />
          );
        })}

      {/* Light catching the top of the band. */}
      <circle
        cx={c}
        cy={c}
        r={inner + ring * 0.62}
        fill="none"
        stroke={`url(#${ids.shine})`}
        strokeWidth={ring * 0.42}
      />

      {/* Gems set into the platinum halo at the four points. */}
      {frame === "platinum" &&
        [0, 90, 180, 270].map((degrees) => {
          const at = point(mid, degrees);
          const r = ring * 0.62;
          return (
            <g key={degrees} transform={`translate(${String(at.x)} ${String(at.y)}) rotate(45)`}>
              <rect
                x={-r}
                y={-r}
                width={r * 2}
                height={r * 2}
                rx={r * 0.2}
                fill={`url(#${ids.gem})`}
                stroke="#fff"
                strokeWidth={Math.max(0.6, ring * 0.1)}
              />
            </g>
          );
        })}

      {/* The Keymaster's crown, resting on the top of the ring. */}
      {frame === "crown" && (
        <g transform={`translate(${String(c)} ${String(ring * 0.9)})`}>
          <g transform={`scale(${String(total / 100)}) translate(-22 -26)`}>
            <path
              d="M4 30 L0 6 L12 17 L22 0 L32 17 L44 6 L40 30 Z"
              fill={`url(#${ids.metal})`}
              stroke="#7a5206"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <rect x="4" y="27" width="36" height="5" rx="1.5" fill="#c08a12" stroke="#7a5206" />
            <circle cx="22" cy="17" r="3.2" fill="#e3245b" stroke="#fff" strokeWidth="0.8" />
            <circle cx="11" cy="22" r="2" fill="#3d8bfd" stroke="#fff" strokeWidth="0.6" />
            <circle cx="33" cy="22" r="2" fill="#3fd19a" stroke="#fff" strokeWidth="0.6" />
            <circle cx="0" cy="6" r="2.2" fill="#fff3b0" />
            <circle cx="22" cy="0" r="2.4" fill="#fff3b0" />
            <circle cx="44" cy="6" r="2.2" fill="#fff3b0" />
          </g>
        </g>
      )}
    </svg>
  );
}

// --- Emblem medallions -------------------------------------------------------------------

/**
 * An emblem avatar as a minted medallion: a rim in its rarity's metal, a domed enamel face
 * in the rarity's colours, the symbol embossed in white and a gloss across the top.
 */
export function Medallion({
  glyph,
  rarity,
  size,
}: {
  glyph: RewardGlyph;
  rarity: Rarity;
  size: number;
}) {
  const uid = useId().replaceAll(":", "");
  const tone = RARITY_TONE[rarity];
  const ids = {
    rim: `${uid}-rim`,
    face: `${uid}-face`,
    gloss: `${uid}-gloss`,
    shadow: `${uid}-shadow`,
    clip: `${uid}-clip`,
  };
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="shrink-0 drop-shadow-[0_3px_6px_rgb(0_0_0/0.22)]"
      aria-hidden="true"
    >
      <defs>
        <Gradient id={ids.rim} stops={METALS[RARITY_METAL[rarity]]} />
        <radialGradient id={ids.face} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor={tone.light} />
          <stop offset="0.55" stopColor={tone.base} />
          <stop offset="1" stopColor={tone.dark} />
        </radialGradient>
        <linearGradient id={ids.gloss} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={ids.shadow} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="1.2" stdDeviation="0.9" floodColor="#000" floodOpacity="0.45" />
        </filter>
        <clipPath id={ids.clip}>
          <circle cx="50" cy="50" r="40" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="49" fill={`url(#${ids.rim})`} />
      <circle cx="50" cy="50" r="48.4" fill="none" stroke="#fff" strokeOpacity="0.45" />
      {/* Milled edge on the rim. */}
      <circle
        cx="50"
        cy="50"
        r="45"
        fill="none"
        stroke="rgb(0 0 0 / 0.18)"
        strokeWidth="3"
        strokeDasharray="1.2 2"
      />
      <circle cx="50" cy="50" r="41.5" fill="rgb(0 0 0 / 0.4)" />
      <circle cx="50" cy="50" r="40" fill={`url(#${ids.face})`} />
      <circle
        cx="50"
        cy="50"
        r="39.3"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.3"
        strokeWidth="1.2"
      />
      <g filter={`url(#${ids.shadow})`}>
        <svg x="24" y="24" width="52" height="52" viewBox="0 0 24 24">
          <Glyph glyph={glyph} color="#fff" />
        </svg>
      </g>
      <g clipPath={`url(#${ids.clip})`}>
        <ellipse cx="50" cy="26" rx="34" ry="18" fill={`url(#${ids.gloss})`} />
      </g>
    </svg>
  );
}

// --- Banners -----------------------------------------------------------------------------

const W = 400;
const H = 100;

function Stars({ count, seed, top = H }: { count: number; seed: number; top?: number }) {
  return (
    <g fill="#fff">
      {scatter(count, seed).map(([x = 0, y = 0, r = 0], index) => (
        <circle key={index} cx={x * W} cy={y * top} r={0.3 + r * 0.9} opacity={0.35 + r * 0.6} />
      ))}
    </g>
  );
}

function BannerScene({ id, uid }: { id: string; uid: string }): ReactNode {
  const g = (name: string) => `${uid}-${name}`;
  const url = (name: string) => `url(#${g(name)})`;
  switch (id) {
    case "circuit":
      return (
        <>
          <defs>
            <Gradient
              id={g("sky")}
              stops={[
                [0, "#062a26"],
                [1, "#0b3f4a"],
              ]}
              x2={1}
              y2={0}
            />
            <filter id={g("glow")}>
              <feGaussianBlur stdDeviation="1.4" />
            </filter>
          </defs>
          <rect width={W} height={H} fill={url("sky")} />
          <g stroke="#2fe0b0" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.75">
            {scatter(16, 11).map(([a = 0, b = 0, d = 0], index) => {
              const x = a * W;
              const y = 10 + b * 80;
              const run = 30 + d * 70;
              const up = d > 0.5 ? -18 : 18;
              return (
                <path
                  key={index}
                  d={`M${String(x)},${String(y)} h${String(run)} l${String(Math.abs(up))},${String(up)} h${String(run * 0.6)}`}
                />
              );
            })}
          </g>
          <g fill="#7dffe0" filter={url("glow")}>
            {scatter(22, 23).map(([a = 0, b = 0], index) => (
              <circle key={index} cx={a * W} cy={10 + b * 80} r="2.4" />
            ))}
          </g>
          <g fill="#c9fff2">
            {scatter(22, 23).map(([a = 0, b = 0], index) => (
              <circle key={index} cx={a * W} cy={10 + b * 80} r="1.3" />
            ))}
          </g>
        </>
      );
    case "tide":
      return (
        <>
          <defs>
            <Gradient
              id={g("sky")}
              stops={[
                [0, "#bfe6ff"],
                [0.5, "#5fb4f0"],
                [1, "#1c5fae"],
              ]}
              x1={0}
              y1={0}
              x2={0}
              y2={1}
            />
            <Gradient
              id={g("w1")}
              stops={[
                [0, "#3d8bfd"],
                [1, "#163f8c"],
              ]}
              x1={0}
              y1={0}
              x2={0}
              y2={1}
            />
            <Gradient
              id={g("w2")}
              stops={[
                [0, "#41d1c6"],
                [1, "#1a6d8f"],
              ]}
              x1={0}
              y1={0}
              x2={0}
              y2={1}
            />
          </defs>
          <rect width={W} height={H} fill={url("sky")} />
          <circle cx="310" cy="26" r="12" fill="#fff8d6" opacity="0.9" />
          <path
            d="M0,55 C50,42 90,64 140,52 S230,40 280,54 S360,62 400,48 V100 H0 Z"
            fill={url("w2")}
            opacity="0.75"
          />
          <path
            d="M0,68 C60,56 100,78 160,66 S250,56 300,70 S370,76 400,64 V100 H0 Z"
            fill={url("w1")}
          />
          <path
            d="M0,68 C60,56 100,78 160,66 S250,56 300,70 S370,76 400,64"
            fill="none"
            stroke="#e9fbff"
            strokeWidth="1.5"
            opacity="0.8"
          />
          <path
            d="M0,84 C70,74 120,92 190,82 S300,76 340,86 S385,88 400,80 V100 H0 Z"
            fill="#0f2f6a"
            opacity="0.85"
          />
        </>
      );
    case "ember":
      return (
        <>
          <defs>
            <Gradient
              id={g("sky")}
              stops={[
                [0, "#1a0500"],
                [0.55, "#5a1200"],
                [1, "#d2440d"],
              ]}
              x1={0}
              y1={0}
              x2={0}
              y2={1}
            />
            <radialGradient id={g("heat")} cx="0.5" cy="1.1" r="0.8">
              <stop offset="0" stopColor="#ffb347" stopOpacity="0.9" />
              <stop offset="1" stopColor="#ff4d00" stopOpacity="0" />
            </radialGradient>
            <filter id={g("glow")}>
              <feGaussianBlur stdDeviation="1.2" />
            </filter>
          </defs>
          <rect width={W} height={H} fill={url("sky")} />
          <rect width={W} height={H} fill={url("heat")} />
          <g filter={url("glow")}>
            {scatter(46, 7).map(([a = 0, b = 0, r = 0], index) => (
              <circle
                key={index}
                cx={a * W}
                cy={20 + b * 80}
                r={0.8 + r * 2.4}
                fill={r > 0.6 ? "#ffe08a" : "#ff8a2a"}
                opacity={0.4 + (1 - b) * 0.6}
              />
            ))}
          </g>
        </>
      );
    case "nebula":
      return (
        <>
          <defs>
            <Gradient
              id={g("sky")}
              stops={[
                [0, "#0b0820"],
                [1, "#1b1145"],
              ]}
            />
            <filter id={g("cloud")} x="-20%" y="-50%" width="140%" height="200%">
              <feGaussianBlur stdDeviation="12" />
            </filter>
          </defs>
          <rect width={W} height={H} fill={url("sky")} />
          <g filter={url("cloud")}>
            <ellipse cx="110" cy="45" rx="90" ry="30" fill="#a45cf0" opacity="0.75" />
            <ellipse cx="250" cy="60" rx="100" ry="28" fill="#3d8bfd" opacity="0.65" />
            <ellipse cx="320" cy="30" rx="60" ry="20" fill="#ff5fa8" opacity="0.5" />
            <ellipse cx="190" cy="40" rx="40" ry="16" fill="#fff" opacity="0.25" />
          </g>
          <Stars count={70} seed={5} />
          <circle cx="292" cy="38" r="2" fill="#fff" />
          <path d="M292,30 V46 M284,38 H300" stroke="#fff" strokeWidth="0.6" opacity="0.8" />
        </>
      );
    case "aurora":
      return (
        <>
          <defs>
            <Gradient
              id={g("sky")}
              stops={[
                [0, "#03101f"],
                [1, "#0c2a3d"],
              ]}
              x1={0}
              y1={0}
              x2={0}
              y2={1}
            />
            <Gradient
              id={g("r1")}
              stops={[
                [0, "#3fd19a"],
                [1, "#3fd19a00"],
              ]}
              x1={0}
              y1={0}
              x2={0}
              y2={1}
            />
            <Gradient
              id={g("r2")}
              stops={[
                [0, "#b07cff"],
                [1, "#41d1c600"],
              ]}
              x1={0}
              y1={0}
              x2={0}
              y2={1}
            />
            <filter id={g("soft")} x="-10%" y="-50%" width="120%" height="200%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>
          <rect width={W} height={H} fill={url("sky")} />
          <Stars count={40} seed={9} top={60} />
          <g filter={url("soft")} className="rw-banner-drift">
            <path
              d="M-20,30 C60,5 120,50 200,25 S330,10 420,35 L420,75 C330,50 270,70 200,62 S60,55 -20,72 Z"
              fill={url("r1")}
              opacity="0.85"
            />
            <path
              d="M-20,45 C80,20 150,60 240,35 S360,30 420,50 L420,80 C340,62 260,80 180,72 S40,70 -20,85 Z"
              fill={url("r2")}
              opacity="0.6"
            />
          </g>
          <path
            d="M0,100 L0,78 L40,64 L70,76 L110,56 L150,74 L190,62 L230,80 L270,60 L310,74 L350,58 L400,72 L400,100 Z"
            fill="#06121c"
          />
        </>
      );
    case "gilded":
      // Art deco in gold: a sunburst rising behind rows of fans, edged with gilt rules.
      return (
        <>
          <defs>
            <Gradient
              id={g("sky")}
              stops={[
                [0, "#2a1a05"],
                [0.6, "#3d2608"],
                [1, "#1a1003"],
              ]}
              x1={0}
              y1={0}
              x2={0}
              y2={1}
            />
            <Gradient id={g("gold")} stops={METALS.gold} x2={1} y2={0} />
            <radialGradient id={g("burst")} cx="0.5" cy="1" r="0.75">
              <stop offset="0" stopColor="#ffd967" stopOpacity="0.75" />
              <stop offset="0.6" stopColor="#d9a521" stopOpacity="0.18" />
              <stop offset="1" stopColor="#d9a521" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width={W} height={H} fill={url("sky")} />
          <rect width={W} height={H} fill={url("burst")} />
          <g stroke={url("gold")} strokeWidth="1" opacity="0.55">
            {Array.from({ length: 19 }, (_, index) => {
              const angle = Math.PI + (index / 18) * Math.PI;
              return (
                <line
                  key={index}
                  x1="200"
                  y1="100"
                  x2={200 + Math.cos(angle) * 230}
                  y2={100 + Math.sin(angle) * 230}
                />
              );
            })}
          </g>
          <g fill="none" stroke={url("gold")} strokeWidth="1.6">
            {Array.from({ length: 9 }, (_, index) => {
              const cx = index * 50;
              return (
                <g key={index}>
                  {[10, 20, 30, 40].map((radius) => (
                    <path
                      key={radius}
                      d={`M${String(cx - radius)},100 A${String(radius)},${String(radius)} 0 0 1 ${String(cx + radius)},100`}
                    />
                  ))}
                </g>
              );
            })}
          </g>
          <circle cx="200" cy="100" r="22" fill={url("gold")} />
          <circle cx="200" cy="100" r="16" fill="#fff3b0" opacity="0.55" />
          <rect y="0" width={W} height="4" fill={url("gold")} />
          <rect y="7" width={W} height="1" fill={url("gold")} opacity="0.8" />
          <rect y="96" width={W} height="4" fill={url("gold")} />
        </>
      );
    default:
      // Dawn: a sunrise over soft hills.
      return (
        <>
          <defs>
            <Gradient
              id={g("sky")}
              stops={[
                [0, "#ffd9b8"],
                [0.5, "#ffb1a3"],
                [1, "#d9a7e8"],
              ]}
              x1={0}
              y1={1}
              x2={0}
              y2={0}
            />
            <radialGradient id={g("sun")}>
              <stop offset="0" stopColor="#fff6d8" />
              <stop offset="0.5" stopColor="#ffd27a" stopOpacity="0.9" />
              <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width={W} height={H} fill={url("sky")} />
          <circle cx="290" cy="70" r="46" fill={url("sun")} />
          <circle cx="290" cy="70" r="15" fill="#fff6d8" />
          <path
            d="M0,74 C70,58 130,82 200,70 S330,56 400,72 V100 H0 Z"
            fill="#f08a7a"
            opacity="0.8"
          />
          <path
            d="M0,86 C90,72 160,94 250,82 S360,76 400,86 V100 H0 Z"
            fill="#c2607a"
            opacity="0.85"
          />
        </>
      );
  }
}

/** A banner's scene, covering its parent (cropped, never stretched). */
export function BannerArt({ id }: { id: string | null }) {
  const uid = useId().replaceAll(":", "");
  return (
    <svg
      viewBox={`0 0 ${String(W)} ${String(H)}`}
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
      aria-hidden="true"
    >
      <BannerScene id={id ?? "dawn"} uid={uid} />
    </svg>
  );
}

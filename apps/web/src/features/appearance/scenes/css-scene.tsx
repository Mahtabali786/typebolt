"use client";

import type { BackgroundScene } from "@typinglab/shared";
import type { CSSProperties, JSX } from "react";

import { sceneCount, seeded } from "../lib/scenes";

/**
 * Background scenes drawn with HTML and CSS alone (appearance.css): every element's place
 * and timing come from a seeded random, so a scene renders the same every time, and all
 * motion is CSS transform/opacity animation on the compositor. Loaded on demand.
 */

type Vars = CSSProperties & Record<`--${string}`, string | number>;

interface SceneProps {
  scene: BackgroundScene;
  density: number;
  lowPower: boolean;
}

const pct = (value: number) => `${(value * 100).toFixed(2)}%`;
const secs = (value: number) => `${value.toFixed(2)}s`;
const COLOURS = [
  "var(--tl-accent)",
  "var(--tl-accent-2)",
  "var(--tl-chart-raw)",
  "var(--tl-warning)",
];

function Dots({
  count,
  salt,
  size,
  duration,
  extra,
}: {
  count: number;
  salt: number;
  size: [number, number];
  duration: [number, number];
  extra?: (index: number) => Vars;
}) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => {
        const px = size[0] + seeded(index, salt + 1) * (size[1] - size[0]);
        const dur = duration[0] + seeded(index, salt + 2) * (duration[1] - duration[0]);
        return (
          <span
            key={index}
            className="sc-dot"
            style={
              {
                left: pct(seeded(index, salt)),
                top: pct(seeded(index, salt + 3)),
                width: px,
                height: px,
                "--dur": secs(dur),
                "--delay": secs(-seeded(index, salt + 4) * dur),
                "--drift": `${((seeded(index, salt + 5) - 0.5) * 80).toFixed(0)}px`,
                ...extra?.(index),
              } as Vars
            }
          />
        );
      })}
    </>
  );
}

function wavePath(amplitude: number, waves: number, phase: number): string {
  // Two identical periods side by side, so sliding by half loops seamlessly.
  const width = 2000;
  const points: string[] = [];
  for (let x = 0; x <= width; x += 20) {
    const y = 50 + amplitude * Math.sin((x / width) * Math.PI * 2 * waves * 2 + phase);
    points.push(`${String(x)},${y.toFixed(1)}`);
  }
  return `M0,100 L${points.join(" L")} L${String(width)},100 Z`;
}

function contour(cx: number, cy: number, radius: number, seed: number): string {
  const points: string[] = [];
  for (let step = 0; step <= 64; step++) {
    const angle = (step / 64) * Math.PI * 2;
    const r =
      radius * (1 + 0.14 * Math.sin(angle * 3 + seed) + 0.07 * Math.sin(angle * 5 + seed * 2.3));
    points.push(
      `${(cx + Math.cos(angle) * r).toFixed(2)},${(cy + Math.sin(angle) * r * 0.8).toFixed(2)}`,
    );
  }
  return `M${points.join(" L")}Z`;
}

function meshLines(): string {
  const cols = 12;
  const rows = 8;
  const point = (c: number, r: number) => {
    const index = r * (cols + 1) + c;
    return [
      (c / cols) * 100 + (seeded(index, 61) - 0.5) * 5,
      (r / rows) * 60 + (seeded(index, 62) - 0.5) * 4,
    ] as const;
  };
  const lines: string[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const [x, y] = point(c, r);
      if (c < cols) {
        const [x2, y2] = point(c + 1, r);
        lines.push(`M${x.toFixed(1)},${y.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`);
      }
      if (r < rows) {
        const [x2, y2] = point(c, r + 1);
        lines.push(`M${x.toFixed(1)},${y.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`);
        if (c < cols) {
          const [x3, y3] = point(c + 1, r + 1);
          lines.push(`M${x.toFixed(1)},${y.toFixed(1)}L${x3.toFixed(1)},${y3.toFixed(1)}`);
        }
      }
    }
  }
  return lines.join("");
}

const HEX_MASK =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='56' height='100'><path d='M28 66L0 50L0 16L28 0L56 16L56 50L28 66L28 100' fill='none' stroke='black' stroke-width='1'/></svg>\")";
const CIRCUIT_MASK =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><g fill='none' stroke='black' stroke-width='1'><path d='M10 20h50v30h40M70 140v-40h40V70M0 90h30v30M100 0v20h30M20 140v-20M140 50h-20'/></g><g fill='black'><circle cx='60' cy='20' r='3'/><circle cx='100' cy='50' r='3'/><circle cx='110' cy='70' r='3'/><circle cx='30' cy='120' r='3'/><circle cx='130' cy='20' r='2.5'/><circle cx='120' cy='50' r='2.5'/></g></svg>\")";

const SHAPES = [
  <polygon key="t" points="12,2 22,20 2,20" />,
  <rect key="s" x="3" y="3" width="18" height="18" rx="2" />,
  <circle key="c" cx="12" cy="12" r="9" />,
  <polygon key="h" points="12,2 21,7 21,17 12,22 3,17 3,7" />,
];

const SCENES: Partial<Record<BackgroundScene, (props: SceneProps) => JSX.Element>> = {
  snowfall: ({ density, lowPower }) => (
    <Dots count={sceneCount(70, density, lowPower)} salt={1} size={[2, 5]} duration={[10, 22]} />
  ),
  // Fine motes drifting in place, a few catching the accent.
  "digital-dust": ({ density, lowPower }) => (
    <Dots
      count={sceneCount(90, density, lowPower)}
      salt={91}
      size={[1, 2.5]}
      duration={[18, 34]}
      extra={(index) => ({
        "--x1": `${((seeded(index, 92) - 0.5) * 60).toFixed(0)}px`,
        "--y1": `${((seeded(index, 93) - 0.5) * 60).toFixed(0)}px`,
        "--x2": `${((seeded(index, 94) - 0.5) * 60).toFixed(0)}px`,
        "--y2": `${((seeded(index, 95) - 0.5) * 60).toFixed(0)}px`,
        "--x3": `${((seeded(index, 96) - 0.5) * 60).toFixed(0)}px`,
        "--y3": `${((seeded(index, 97) - 0.5) * 60).toFixed(0)}px`,
        background: seeded(index, 98) < 0.25 ? "var(--tl-accent)" : "var(--tl-fg)",
      })}
    />
  ),
  particles: ({ density, lowPower }) => (
    <Dots count={sceneCount(40, density, lowPower)} salt={11} size={[2, 5]} duration={[14, 26]} />
  ),
  fireflies: ({ density, lowPower }) => (
    <Dots
      count={sceneCount(26, density, lowPower)}
      salt={21}
      size={[10, 18]}
      duration={[9, 16]}
      extra={(index) => ({
        "--x1": `${((seeded(index, 23) - 0.5) * 90).toFixed(0)}px`,
        "--y1": `${((seeded(index, 24) - 0.5) * 70).toFixed(0)}px`,
        "--x2": `${((seeded(index, 25) - 0.5) * 90).toFixed(0)}px`,
        "--y2": `${((seeded(index, 26) - 0.5) * 70).toFixed(0)}px`,
        "--x3": `${((seeded(index, 27) - 0.5) * 90).toFixed(0)}px`,
        "--y3": `${((seeded(index, 28) - 0.5) * 70).toFixed(0)}px`,
      })}
    />
  ),
  rainfall: ({ density, lowPower }) => (
    <>
      {Array.from({ length: sceneCount(80, density, lowPower) }, (_, index) => {
        const dur = 0.7 + seeded(index, 32) * 0.6;
        return (
          <span
            key={index}
            className="sc-rain"
            style={
              {
                left: pct(seeded(index, 31) * 1.2),
                height: 40 + seeded(index, 33) * 50,
                "--dur": secs(dur),
                "--delay": secs(-seeded(index, 34) * dur),
              } as Vars
            }
          />
        );
      })}
    </>
  ),
  bokeh: ({ density, lowPower }) => (
    <Dots
      count={sceneCount(18, density, lowPower)}
      salt={41}
      size={[60, 180]}
      duration={[12, 22]}
      extra={(index) => ({
        "--c": COLOURS[index % COLOURS.length] ?? "var(--tl-accent)",
        "--dx": `${((seeded(index, 42) - 0.5) * 10).toFixed(1)}cqw`,
        "--dy": `${((seeded(index, 43) - 0.5) * 8).toFixed(1)}cqh`,
      })}
    />
  ),
  "retro-pixels": ({ density, lowPower }) => (
    <>
      {Array.from({ length: sceneCount(60, density, lowPower) }, (_, index) => {
        const size = [6, 8, 12][index % 3] ?? 8;
        const dur = 3 + seeded(index, 52) * 5;
        return (
          <span
            key={index}
            className="sc-pixel"
            style={
              {
                left: `${String(Math.floor(seeded(index, 50) * 60) * (100 / 60))}%`,
                top: `${String(Math.floor(seeded(index, 51) * 40) * (100 / 40))}%`,
                width: size,
                height: size,
                "--c": COLOURS[index % 3] ?? "var(--tl-accent)",
                "--dur": secs(dur),
                "--delay": secs(-seeded(index, 53) * dur),
              } as Vars
            }
          />
        );
      })}
    </>
  ),
  "floating-geometry": ({ density, lowPower }) => (
    <>
      {Array.from({ length: sceneCount(12, density, lowPower) }, (_, index) => {
        const size = 28 + seeded(index, 71) * 56;
        return (
          <svg
            key={index}
            className="sc-shape"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={0.8}
            style={
              {
                left: pct(seeded(index, 72)),
                top: pct(seeded(index, 73)),
                width: size,
                height: size,
                "--c": COLOURS[index % 2] ?? "var(--tl-accent)",
                "--dur": secs(16 + seeded(index, 74) * 14),
                "--dx": `${((seeded(index, 75) - 0.5) * 120).toFixed(0)}px`,
                "--dy": `${((seeded(index, 76) - 0.5) * 120).toFixed(0)}px`,
                "--r": `${((seeded(index, 77) - 0.5) * 240).toFixed(0)}deg`,
              } as Vars
            }
          >
            {SHAPES[index % SHAPES.length]}
          </svg>
        );
      })}
    </>
  ),
  starfield: ({ density, lowPower }) => {
    const count = sceneCount(150, density, lowPower);
    return (
      <>
        {[0, 1, 2].map((layer) => (
          <div
            key={layer}
            className="sc-stars"
            style={{ "--dur": secs(3 + layer * 2), "--delay": secs(-layer) } as Vars}
          >
            {Array.from({ length: Math.ceil(count / 3) }, (_, index) => {
              const size = layer === 2 ? 2 : layer === 1 ? 1.5 : 1;
              return (
                <span
                  key={index}
                  style={{
                    left: pct(seeded(index, 80 + layer)),
                    top: pct(seeded(index, 90 + layer)),
                    width: size,
                    height: size,
                  }}
                />
              );
            })}
          </div>
        ))}
        {[0, 1].map((index) => (
          <span
            key={index}
            className="sc-shooting"
            style={
              {
                left: index ? "80%" : "55%",
                top: index ? "12%" : "28%",
                "--dur": secs(index ? 13 : 9),
                "--delay": secs(-index * 5),
              } as Vars
            }
          />
        ))}
      </>
    );
  },
  galaxy: ({ density, lowPower }) => (
    <>
      <div className="sc-galaxy-spiral" style={{ "--dur": "120s" } as Vars} />
      {SCENES.starfield?.({ scene: "starfield", density: density * 0.6, lowPower })}
    </>
  ),
  aurora: () => (
    <>
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="sc-ribbon"
          style={
            {
              top: `${String(-6 + index * 14)}%`,
              "--c": COLOURS[index] ?? "var(--tl-accent)",
              "--dur": secs(14 + index * 5),
              "--delay": secs(-index * 4),
            } as Vars
          }
        />
      ))}
    </>
  ),
  "gradient-orbs": () => (
    <>
      {[0, 1, 2, 3].map((index) => (
        <span
          key={index}
          className="sc-blob"
          style={
            {
              left: pct(seeded(index, 101) * 0.8),
              top: pct(seeded(index, 102) * 0.8),
              width: "42cqmax",
              height: "42cqmax",
              "--c": COLOURS[index % 3] ?? "var(--tl-accent)",
              "--dur": secs(18 + index * 4),
              "--delay": secs(-index * 5),
              "--dx": `${((seeded(index, 103) - 0.5) * 20).toFixed(0)}cqw`,
              "--dy": `${((seeded(index, 104) - 0.5) * 20).toFixed(0)}cqh`,
            } as Vars
          }
        />
      ))}
    </>
  ),
  "mesh-gradient": () => (
    <>
      {[
        ["-10%", "-20%", 0],
        ["55%", "-15%", 1],
        ["-5%", "50%", 2],
        ["50%", "45%", 0],
      ].map(([left, top, colour], index) => (
        <span
          key={index}
          className="sc-blob"
          style={
            {
              left: left,
              top: top,
              width: "70cqmax",
              height: "70cqmax",
              "--c": COLOURS[colour as number] ?? "var(--tl-accent)",
              "--a": "18%",
              "--dur": secs(22 + index * 3),
              "--delay": secs(-index * 6),
              "--dx": index % 2 ? "-8cqw" : "8cqw",
              "--dy": index < 2 ? "6cqh" : "-6cqh",
            } as Vars
          }
        />
      ))}
    </>
  ),
  glass: () => (
    <div className="sc-glass absolute inset-0">
      {SCENES["mesh-gradient"]?.({ scene: "mesh-gradient", density: 0, lowPower: false })}
    </div>
  ),
  smoke: ({ density, lowPower }) => (
    <>
      {Array.from({ length: Math.max(3, sceneCount(8, density, lowPower)) }, (_, index) => (
        <span
          key={index}
          className="sc-blob"
          style={
            {
              left: pct(seeded(index, 111) * 0.9 - 0.1),
              top: "55%",
              width: "40cqmax",
              height: "40cqmax",
              "--a": "14%",
              "--dur": secs(18 + seeded(index, 112) * 10),
              "--delay": secs(-seeded(index, 113) * 20),
              "--dx": `${((seeded(index, 114) - 0.5) * 16).toFixed(0)}cqw`,
            } as Vars
          }
        />
      ))}
    </>
  ),
  spotlight: () => (
    <>
      <span className="sc-cone" style={{ "--dur": "14s" } as Vars} />
      <span className="sc-cone" style={{ "--dur": "19s", "--delay": "-7s" } as Vars} />
    </>
  ),
  holographic: () => <span className="sc-holo" style={{ "--dur": "16s" } as Vars} />,
  "energy-field": () => (
    <>
      <span className="sc-energy-core" style={{ "--dur": "40s" } as Vars} />
      {[0, 1, 2, 3].map((index) => (
        <span
          key={index}
          className="sc-pulse-ring"
          style={{ "--dur": "8s", "--delay": secs(-index * 2) } as Vars}
        />
      ))}
    </>
  ),
  "liquid-waves": () => (
    <>
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="sc-wave"
          style={
            {
              "--h": `${String(26 + index * 8)}%`,
              "--c": COLOURS[index] ?? "var(--tl-accent)",
              "--a": `${String(12 - index * 3)}%`,
              "--dur": secs(18 + index * 7),
            } as Vars
          }
        >
          <svg viewBox="0 0 2000 100" preserveAspectRatio="none">
            <path d={wavePath(14 + index * 6, 2 + index, index * 1.3)} fill="currentColor" />
          </svg>
        </div>
      ))}
    </>
  ),
  "engineering-grid": () => <div className="sc-pattern sc-engineering" />,
  "dot-matrix": () => <div className="sc-pattern sc-dots" style={{ "--dur": "6s" } as Vars} />,
  "hex-grid": () => (
    <div className="sc-pattern">
      <div
        className="sc-masked absolute inset-0"
        style={{ maskImage: HEX_MASK, WebkitMaskImage: HEX_MASK }}
      />
    </div>
  ),
  "circuit-board": () => (
    <div className="sc-pattern">
      <div
        className="sc-masked absolute inset-0"
        style={{
          maskImage: CIRCUIT_MASK,
          WebkitMaskImage: CIRCUIT_MASK,
          background: "color-mix(in srgb, var(--tl-accent) 26%, transparent)",
        }}
      />
    </div>
  ),
  "concentric-rings": () => <div className="sc-rings" style={{ "--dur": "10s" } as Vars} />,
  "perspective-grid": () => (
    <div className="sc-perspective">
      <div className="sc-perspective-grid" style={{ "--dur": "3s" } as Vars} />
    </div>
  ),
  "wireframe-mesh": () => (
    <svg
      className="sc-line-art sc-moving"
      viewBox="0 0 100 60"
      preserveAspectRatio="xMidYMid slice"
      style={{ "--dur": "30s" } as Vars}
    >
      <path
        d={meshLines()}
        fill="none"
        stroke="currentColor"
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  ),
  topographic: () => (
    <svg className="sc-line-art" viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice">
      <g fill="none" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke">
        {[
          [24, 18, 1.1],
          [78, 42, 2.7],
          [55, 8, 4.1],
        ].flatMap(([cx = 0, cy = 0, seed = 0], centre) =>
          Array.from({ length: 9 }, (_, ring) => (
            <path
              key={`${String(centre)}-${String(ring)}`}
              d={contour(cx, cy, 3 + ring * 3.2, seed + ring * 0.35)}
              vectorEffect="non-scaling-stroke"
            />
          )),
        )}
      </g>
    </svg>
  ),
  "film-grain": () => <span className="sc-grain" style={{ "--dur": "0.9s" } as Vars} />,
  // Light versions of the canvas scenes (low-powered devices, previews).
  "digital-rain": ({ density, lowPower }) =>
    SCENES.rainfall?.({ scene: "rainfall", density: density * 0.6, lowPower }) ?? <></>,
  "neon-trails": () => SCENES.aurora?.({ scene: "aurora", density: 0, lowPower: false }) ?? <></>,
};

export default function CssScene(props: SceneProps) {
  const draw = SCENES[props.scene];
  if (!draw) return null;
  return (
    <div className={`sc sc-${props.scene}`} aria-hidden="true">
      {draw(props)}
    </div>
  );
}

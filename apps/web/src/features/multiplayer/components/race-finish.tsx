"use client";

import { LANGUAGES, type RacePlayer, type RoomState } from "@typinglab/shared";
import Link from "next/link";
import { useId, useMemo, useState, type ReactNode } from "react";

import { smoothArea, smoothPath } from "@/components/charts/smooth-path";
import { Avatar } from "@/components/ui/avatar";
import { GuestBadge } from "@/features/auth/components/user-menu";
import { Button, ButtonLink } from "@/components/ui/button";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { useMotion } from "@/features/typing/lib/motion";
import { cx } from "@/lib/cx";
import { useAppearanceStore } from "@/stores/appearance-store";

import { CelebrationCanvas, PlaceBadge } from "./finish-celebration";

import {
  finishHeadline,
  formatDelta,
  ordinal,
  OUTCOME_LABELS,
  resultBadges,
  speedSeries,
} from "../lib/race";

const seconds = (ms: number) => String(Math.round(ms / 1000));

function Stat({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return (
    <div className="flex flex-col gap-0.5 px-4 py-3">
      <span className="text-[10px] font-medium tracking-wide text-fg-muted uppercase">{label}</span>
      <span className="text-xl font-bold tabular-nums">
        {value}
        {unit && <span className="ms-1 text-xs font-normal text-fg-muted">{unit}</span>}
      </span>
    </div>
  );
}

// --- Speed chart -------------------------------------------------------------------------

const W = 640;
const H = 200;
const PAD = { top: 16, right: 12, bottom: 26, left: 34 };

interface Series {
  label: string;
  values: number[];
  /** A theme colour token; text never wears it. */
  color: string;
}

/**
 * Speed during the race: the player against their closest rival, with the player's average.
 * Values come from the server's per-second trace of each racer's replayed keystrokes.
 */
function SpeedChart({
  mine,
  rival,
  average,
}: {
  mine: Series;
  rival: Series | null;
  average: number;
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const length = Math.max(mine.values.length, rival?.values.length ?? 0);
  const top = Math.max(40, ...mine.values, ...(rival?.values ?? []), average);
  const yMax = Math.ceil((top * 1.1) / 20) * 20;
  const x = (second: number) =>
    PAD.left + (second / Math.max(1, length - 1)) * (W - PAD.left - PAD.right);
  const y = (wpm: number) => PAD.top + (1 - wpm / yMax) * (H - PAD.top - PAD.bottom);
  const points = (values: number[]) =>
    values.map((value, second) => ({ x: x(second), y: y(value) }));
  // A few hundred points at most, and only after the race: cheap enough per render (hover).
  const minePath = smoothPath(points(mine.values));
  const rivalPath = rival ? smoothPath(points(rival.values)) : null;
  const peak = mine.values.reduce(
    (best, value, second) => (value > best.value ? { value, second } : best),
    { value: 0, second: 0 },
  );
  const yTicks = Array.from({ length: yMax / 20 + 1 }, (_, index) => index * 20).filter(
    (tick) => yMax <= 100 || tick % 40 === 0,
  );
  const xTicks = Array.from(
    { length: Math.floor((length - 1) / 15) },
    (_, index) => (index + 1) * 15,
  );

  const pick = (clientX: number, rect: DOMRect) => {
    const ratio = ((clientX - rect.left) / rect.width) * W;
    const second = Math.round(((ratio - PAD.left) / (W - PAD.left - PAD.right)) * (length - 1));
    setHover(Math.min(length - 1, Math.max(0, second)));
  };

  return (
    <figure className="flex flex-col gap-2" aria-labelledby={`${id}-title`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption id={`${id}-title`} className="text-sm font-semibold">
          Speed during the race
        </figcaption>
        <div className="flex flex-wrap items-center gap-4 text-xs text-fg-muted">
          {[mine, ...(rival ? [rival] : [])].map((series) => (
            <span key={series.label} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: series.color }} />
              {series.label}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-fg-muted" />
            Your average
          </span>
        </div>
      </div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${String(W)} ${String(H)}`}
          className="w-full touch-none"
          role="img"
          aria-label={`Your speed peaked at ${String(peak.value)} wpm; your average was ${String(average)} wpm.`}
          tabIndex={0}
          onPointerMove={(event) => {
            pick(event.clientX, event.currentTarget.getBoundingClientRect());
          }}
          onPointerLeave={() => {
            setHover(null);
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const step = event.key === "ArrowRight" ? 1 : -1;
            setHover((current) =>
              Math.min(length - 1, Math.max(0, (current ?? peak.second) + step)),
            );
          }}
          onBlur={() => {
            setHover(null);
          }}
        >
          <defs>
            <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={mine.color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={mine.color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {yTicks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--tl-border)"
                strokeDasharray={tick === 0 ? undefined : "2 4"}
              />
              <text
                x={PAD.left - 6}
                y={y(tick) + 3}
                textAnchor="end"
                className="fill-fg-muted text-[10px]"
              >
                {tick}
              </text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <text
              key={tick}
              x={x(tick)}
              y={H - 8}
              textAnchor="middle"
              className="fill-fg-muted text-[10px]"
            >
              {tick} s
            </text>
          ))}
          <path
            d={smoothArea(points(mine.values), y(0))}
            fill={`url(#${id}-fill)`}
            className="animate-[tl-fade-up_0.9s_ease-out_both]"
          />
          {rival && rivalPath && (
            <path
              d={rivalPath}
              pathLength={1}
              fill="none"
              stroke={rival.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              className="tl-draw"
            />
          )}
          <path
            d={minePath}
            pathLength={1}
            fill="none"
            stroke={mine.color}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="tl-draw"
          />
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(average)}
            y2={y(average)}
            stroke="var(--tl-fg-muted)"
            strokeDasharray="5 4"
          />
          <text x={PAD.left + 4} y={y(average) - 4} className="fill-fg-muted text-[10px]">
            Ø {average}
          </text>
          {peak.value > 0 && (
            <g className="animate-[tl-fade-up_0.4s_ease-out_0.8s_both]">
              <circle
                cx={x(peak.second)}
                cy={y(peak.value)}
                r="4.5"
                fill={mine.color}
                stroke="var(--tl-surface)"
                strokeWidth="2"
              />
              <text
                x={x(peak.second)}
                y={y(peak.value) - 9}
                textAnchor="middle"
                className="fill-fg text-[10px] font-semibold"
              >
                Peak {peak.value}
              </text>
            </g>
          )}
          {hover !== null && (
            <g>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={PAD.top}
                y2={H - PAD.bottom}
                stroke="var(--tl-fg-subtle)"
                strokeDasharray="3 3"
              />
              {[rival, mine].map((series) =>
                series?.values[hover] !== undefined ? (
                  <circle
                    key={series.label}
                    cx={x(hover)}
                    cy={y(series.values[hover] ?? 0)}
                    r="4"
                    fill={series.color}
                    stroke="var(--tl-surface)"
                    strokeWidth="2"
                  />
                ) : null,
              )}
            </g>
          )}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-1 min-w-32 rounded-lg border border-border bg-surface/95 px-3 py-2 text-xs tabular-nums shadow-lg backdrop-blur-sm"
            style={{
              left: `${String((x(hover) / W) * 100)}%`,
              transform: x(hover) > W / 2 ? "translateX(calc(-100% - 8px))" : "translateX(8px)",
            }}
          >
            <p className="mb-1 text-fg-muted">Second {hover}</p>
            {[mine, ...(rival ? [rival] : [])].map((series) => (
              <p key={series.label} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-fg-muted">
                  <span className="size-2 rounded-full" style={{ background: series.color }} />
                  {series.label}
                </span>
                <span className="font-semibold">{series.values[hover] ?? "–"} wpm</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <details className="text-xs text-fg-muted">
        <summary className="cursor-pointer select-none">Show as table</summary>
        <div className="mt-2 max-h-48 overflow-y-auto">
          <table className="w-full tabular-nums">
            <thead>
              <tr>
                <th className="text-start font-medium">Second</th>
                <th className="text-end font-medium">{mine.label}</th>
                {rival && <th className="text-end font-medium">{rival.label}</th>}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length }, (_, second) => (
                <tr key={second}>
                  <td>{second}</td>
                  <td className="text-end">{mine.values[second] ?? "–"}</td>
                  {rival && <td className="text-end">{rival.values[second] ?? "–"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

// --- Podium ------------------------------------------------------------------------------

const PODIUM = {
  1: { height: "h-28", tone: "bg-gold text-gold-ink", ring: "ring-gold", delay: "0.35s" },
  2: { height: "h-20", tone: "bg-silver text-silver-ink", ring: "ring-silver", delay: "0.2s" },
  3: { height: "h-14", tone: "bg-bronze text-bronze-ink", ring: "ring-bronze", delay: "0.05s" },
} as const;

function Podium({ players, me }: { players: RacePlayer[]; me: string | undefined }) {
  const placed = players.filter((player) => player.place !== null && player.place <= 3);
  if (placed.length < 2) return null;
  const order = [2, 1, 3]
    .map((place) => placed.find((player) => player.place === place))
    .filter((player): player is RacePlayer => player !== undefined);
  return (
    <div className="flex items-end justify-center gap-2 pt-4" aria-label="Podium" data-celebrate="">
      {order.map((player) => {
        const place = (player.place ?? 3) as 1 | 2 | 3;
        const style = PODIUM[place];
        const isMe = player.username === me;
        return (
          <div key={player.username} className="flex w-28 flex-col items-center gap-1 sm:w-36">
            <span
              className="flex animate-[tl-fade-up_0.5s_ease-out_both] flex-col items-center gap-1"
              style={{ animationDelay: `calc(${style.delay} + 0.45s)` }}
            >
              {place === 1 && (
                <svg aria-hidden="true" viewBox="0 0 24 16" className="h-4 w-6 fill-gold">
                  <path d="M2 14h20l1-10-6 4-5-7-5 7-6-4 1 10Z" />
                </svg>
              )}
              <span
                className={cx("rounded-full ring-3 ring-offset-2 ring-offset-surface", style.ring)}
              >
                <Avatar
                  name={player.displayName}
                  url={player.avatarUrl}
                  size={place === 1 ? "md" : "sm"}
                />
              </span>
              <span
                className={cx("max-w-full truncate text-sm font-semibold", isMe && "text-accent")}
              >
                {isMe ? "You" : player.displayName}
              </span>
              <span className="text-xs text-fg-muted tabular-nums">
                {player.result ? Math.round(player.result.wpm) : "–"} wpm
              </span>
            </span>
            <div
              className={cx(
                "relative flex w-full origin-bottom animate-[tl-rise_0.6s_cubic-bezier(0.22,1,0.36,1)_both] items-center justify-center overflow-hidden rounded-t-lg text-2xl font-black shadow-inner",
                style.height,
                style.tone,
              )}
              style={{ animationDelay: style.delay }}
            >
              {/* A soft top light, so the block reads as a step rather than a flat bar. */}
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/35 to-transparent"
              />
              <span className="relative">{place}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// --- Results view ------------------------------------------------------------------------

const PLACE_TONE: Record<number, string> = {
  1: "bg-gold text-gold-ink",
  2: "bg-silver text-silver-ink",
  3: "bg-bronze text-bronze-ink",
};

/** The header's tint for the player's own place. */
const HEADER_TONE: Record<number, string> = {
  1: "bg-gradient-to-r from-gold/25 via-gold/10 to-transparent",
  2: "bg-gradient-to-r from-silver/30 via-silver/10 to-transparent",
  3: "bg-gradient-to-r from-bronze/25 via-bronze/10 to-transparent",
};

interface RaceFinishProps {
  room: RoomState;
  me: string | undefined;
  title: string;
  /** The main "race again" action (rematch, next public race or a new search). */
  primary:
    { label: string; pending: boolean; onClick: () => void } | { label: string; href: string };
  error: ReactNode;
}

/**
 * The results screen: the player's place and numbers, their speed against the closest
 * rival, the podium, the full ranking with badges, and achievements the race unlocked.
 * Every number comes from the server's scored submissions and replayed keystrokes.
 */
export function RaceFinish({ room, me, title, primary, error }: RaceFinishProps) {
  const { preferences } = useTypingPreferences();
  const motion = useMotion(preferences.display);
  const raceEffects = useAppearanceStore((state) => state.appearance.raceEffects);
  const ranked = useMemo(
    () =>
      [...room.players].sort(
        (a, b) => (a.place ?? Number.MAX_SAFE_INTEGER) - (b.place ?? Number.MAX_SAFE_INTEGER),
      ),
    [room.players],
  );
  const mine = room.players.find((player) => player.username === me);
  const racers = room.players.filter((player) => player.result !== null || player.outcome).length;
  const badges = resultBadges(room.players);
  const rated = room.players.some((player) => player.rating !== null);
  const language = LANGUAGES[room.settings.language].name;
  const words = room.preview ? room.preview.trim().split(/\s+/).length : room.settings.wordCount;

  // The rival on the chart: the runner-up when the player won, otherwise the winner.
  const rival = ranked.find(
    (player) =>
      player.username !== me && player.trace && player.place === (mine?.place === 1 ? 2 : 1),
  );

  return (
    <section
      aria-label="Race results"
      // Entrances (badge, podium, chart) stop with motion off or a reduced-motion request.
      data-celebrate=""
      data-still={motion ? undefined : ""}
      className={cx(
        "flex flex-col overflow-hidden rounded-(--radius-card) border border-border bg-surface shadow-sm",
        motion && raceEffects.includes("completion-transition") && "rt-complete",
      )}
    >
      <CelebrationCanvas
        place={mine?.result ? mine.place : null}
        enabled={
          motion !== null &&
          preferences.display.particleEffects &&
          raceEffects.includes("victory-confetti")
        }
      />
      <div
        className={cx(
          "flex flex-wrap items-center justify-between gap-4 px-5 py-5",
          (mine?.place ? HEADER_TONE[mine.place] : undefined) ?? "bg-surface-muted/60",
        )}
      >
        <div className="flex items-center gap-4">
          {mine?.place ? (
            <PlaceBadge place={mine.place} animate={motion !== null} />
          ) : (
            <span className="text-5xl font-black tracking-tight text-fg-muted">–</span>
          )}
          <div
            className="flex animate-[tl-fade-up_0.5s_ease-out_0.25s_both] flex-col"
            data-celebrate=""
          >
            <span className="text-xl font-bold">
              {mine ? finishHeadline(mine.place, racers) : "Race over"}
            </span>
            <span className="text-sm text-fg-muted">
              {title} · {language} · {racers} {racers === 1 ? "racer" : "racers"}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {"href" in primary ? (
            <ButtonLink href={primary.href}>{primary.label}</ButtonLink>
          ) : (
            <Button pending={primary.pending} onClick={primary.onClick}>
              {primary.label}
            </Button>
          )}
          <ButtonLink href="/race" variant="secondary">
            Lobby
          </ButtonLink>
        </div>
      </div>

      {mine?.result && (
        <div className="grid grid-cols-2 divide-x divide-y divide-border border-y border-border sm:grid-cols-5 sm:divide-y-0">
          <Stat label="Speed" value={Math.round(mine.result.wpm)} unit="wpm" />
          <Stat label="Accuracy" value={mine.result.accuracy.toFixed(0)} unit="%" />
          <Stat label="Time" value={seconds(mine.result.durationMs)} unit="s" />
          <Stat label="Races" value={mine.races ?? "–"} />
          <Stat
            label={mine.rating ? "Rating" : "Words"}
            value={
              mine.rating ? (
                <>
                  {Math.round(mine.rating.after)}{" "}
                  <span
                    className={cx(
                      "text-sm",
                      mine.rating.delta >= 0 ? "text-success" : "text-error",
                    )}
                  >
                    {formatDelta(mine.rating.delta)}
                  </span>
                </>
              ) : (
                words
              )
            }
          />
        </div>
      )}

      <div className="flex flex-col gap-6 p-5">
        {mine && mine.achievements.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-accent/30 bg-accent-soft px-4 py-3 text-sm">
            <span aria-hidden="true">🏆</span>
            <span className="font-semibold">Achievement unlocked:</span>
            {mine.achievements.map((achievement) => (
              <span
                key={achievement.code}
                className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium"
              >
                {achievement.name}
              </span>
            ))}
            <Link href="/achievements" className="ms-auto text-xs text-accent hover:underline">
              All achievements
            </Link>
          </div>
        )}

        {mine?.trace && mine.result && (
          <SpeedChart
            mine={{ label: "You", values: speedSeries(mine.trace), color: "var(--tl-accent)" }}
            rival={
              rival?.trace
                ? {
                    label: `${rival.displayName} (${rival.place ? ordinal(rival.place) : "–"})`,
                    values: speedSeries(rival.trace),
                    color: "var(--tl-chart-raw)",
                  }
                : null
            }
            average={Math.round(mine.result.wpm)}
          />
        )}

        <Podium players={room.players} me={me} />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="text-[11px] tracking-wide text-fg-muted uppercase">
              <tr className="border-b border-border">
                <th className="px-2 py-2 text-start font-medium">#</th>
                <th className="px-2 py-2 text-start font-medium">Player</th>
                <th className="px-2 py-2 text-end font-medium">WPM</th>
                <th className="px-2 py-2 text-end font-medium">Accuracy</th>
                <th className="px-2 py-2 text-end font-medium">Time</th>
                <th className="px-2 py-2 text-end font-medium">Races</th>
                {rated && <th className="px-2 py-2 text-end font-medium">Rating</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ranked.map((player) => {
                const isMe = player.username === me;
                return (
                  <tr key={player.username} className={cx(isMe && "bg-accent-soft/60")}>
                    <td className="px-2 py-2.5">
                      <span
                        className={cx(
                          "inline-flex size-6 items-center justify-center rounded-md text-xs font-bold",
                          (player.place === null ? undefined : PLACE_TONE[player.place]) ??
                            "bg-surface-muted text-fg-muted",
                        )}
                      >
                        {player.place ?? "–"}
                      </span>
                    </td>
                    <td className="px-2 py-2.5">
                      <span className="flex items-center gap-2">
                        <Avatar name={player.displayName} url={player.avatarUrl} size="xs" />
                        <span className={cx("truncate", isMe && "font-semibold")}>
                          {isMe ? "You" : player.displayName}
                        </span>
                        {player.guest && <GuestBadge />}
                        {badges.get(player.username)?.map((badge) => (
                          <span
                            key={badge}
                            className="rounded border border-border px-1.5 text-[10px] text-fg-muted"
                          >
                            {badge}
                          </span>
                        ))}
                        {player.result && !player.result.verified && (
                          <span className="rounded border border-warning/40 px-1.5 text-[10px] text-warning">
                            not verified
                          </span>
                        )}
                      </span>
                    </td>
                    <td
                      className={cx("px-2 py-2.5 text-end tabular-nums", isMe && "font-semibold")}
                    >
                      {player.result ? Math.round(player.result.wpm) : "–"}
                    </td>
                    <td className="px-2 py-2.5 text-end tabular-nums">
                      {player.result ? `${player.result.accuracy.toFixed(0)}%` : "–"}
                    </td>
                    <td className="px-2 py-2.5 text-end tabular-nums">
                      {player.result
                        ? `${seconds(player.result.durationMs)} s`
                        : player.outcome
                          ? OUTCOME_LABELS[player.outcome]
                          : "–"}
                    </td>
                    <td className="px-2 py-2.5 text-end tabular-nums">{player.races ?? "–"}</td>
                    {rated && (
                      <td className="px-2 py-2.5 text-end tabular-nums">
                        {player.rating ? (
                          <>
                            {Math.round(player.rating.after)}{" "}
                            <span
                              className={player.rating.delta >= 0 ? "text-success" : "text-error"}
                            >
                              ({formatDelta(player.rating.delta)})
                            </span>
                          </>
                        ) : (
                          "–"
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {error}
        <p className="flex flex-wrap justify-between gap-2 text-xs text-fg-muted">
          <span>
            {room.visibility === "PRIVATE"
              ? "Everyone is through. Rematch opens a new room with the same settings."
              : room.visibility === "PUBLIC"
                ? "Everyone is through. Quick Join takes you to the next public race."
                : "Ranked race: ratings change with every result."}
          </span>
          <Link
            href={`/race/results/${room.competitionId}`}
            className="text-accent hover:underline"
          >
            Saved results
          </Link>
        </p>
      </div>
    </section>
  );
}

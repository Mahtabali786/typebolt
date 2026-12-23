"use client";

import { LANGUAGES, type RacePlayer, type RoomState } from "@typinglab/shared";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import { EarnedRewards } from "@/features/achievements/components/reward-reveal";
import { useAuth } from "@/features/auth/api";
import { DivisionBadge } from "@/components/ui/division-badge";
import { GuestBadge } from "@/features/auth/components/user-menu";

import { VirtualBadge } from "./virtual-badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { useMotion } from "@/features/typing/lib/motion";
import { cx } from "@/lib/cx";
import { shortTime } from "@/lib/clock";
import { useAppearanceStore } from "@/stores/appearance-store";

import { CelebrationCanvas, CountUp, countSeconds, PlaceBadge } from "./finish-celebration";
import { SpeedChart } from "./speed-chart";

import {
  finishHeadline,
  formatDelta,
  ordinal,
  OUTCOME_LABELS,
  raceMoments,
  resultBadges,
  rawSpeedSeries,
  speedSeries,
} from "../lib/race";

/** The other racers' lines on the speed chart (drawn light, behind your own). */
// Distinct hues, none of them the accent (your own line) or the average's amber.
const OTHER_COLORS = [
  "#38bdf8",
  "#c084fc",
  "#f472b6",
  "#34d399",
  "#fb7185",
  "#a3e635",
  "#94a3b8",
] as const;

function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: ReactNode;
  unit?: string | undefined;
}) {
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

// --- Podium ------------------------------------------------------------------------------

const PODIUM = {
  1: { height: "h-28", tone: "bg-gold text-gold-ink", ring: "ring-gold", delay: "0.35s" },
  2: { height: "h-20", tone: "bg-silver text-silver-ink", ring: "ring-silver", delay: "0.2s" },
  3: { height: "h-14", tone: "bg-bronze text-bronze-ink", ring: "ring-bronze", delay: "0.05s" },
} as const;

/** A racer still typing, on the podium step they're heading for: a ring of their progress. */
function ProgressRing({ player }: { player: RacePlayer }) {
  const share = Math.min(1, Math.max(0, player.progress));
  const r = 17;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative flex size-11 items-center justify-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="20" cy="20" r={r} fill="none" stroke="var(--tl-border)" strokeWidth="3" />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke="var(--tl-accent)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - share)}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <span className="text-[11px] font-bold tabular-nums">{Math.round(share * 100)}%</span>
    </span>
  );
}

function Podium({
  players,
  me,
  racing,
}: {
  players: RacePlayer[];
  me: string | undefined;
  /** Still typing, best progress first: they hold the steps nobody has claimed yet. */
  racing: RacePlayer[];
}) {
  const placed = players.filter((player) => player.place !== null && player.place <= 3);
  if (placed.length + racing.length < 2 || placed.length === 0) return null;
  const waiting = [...racing];
  const slots = [1, 2, 3].map((place) => {
    const found = placed.find((player) => player.place === place);
    if (found) return { place, player: found, pending: false };
    const next = waiting.shift();
    return next ? { place, player: next, pending: true } : null;
  });
  const order = [slots[1], slots[0], slots[2]].filter(
    (slot): slot is NonNullable<typeof slot> => slot !== null,
  );
  return (
    <div className="flex items-end justify-center gap-2 pt-4" aria-label="Podium" data-celebrate="">
      {order.map(({ player, pending, ...slot }) => {
        const place = slot.place as 1 | 2 | 3;
        const style = PODIUM[place];
        const isMe = player.username === me;
        return (
          <div key={player.username} className="flex w-28 flex-col items-center gap-1 sm:w-36">
            <span
              className="flex animate-[tl-fade-up_0.5s_ease-out_both] flex-col items-center gap-1"
              style={{ animationDelay: `calc(${style.delay} + 0.45s)` }}
            >
              {place === 1 && !pending && (
                <svg aria-hidden="true" viewBox="0 0 24 16" className="h-4 w-6 fill-gold">
                  <path d="M2 14h20l1-10-6 4-5-7-5 7-6-4 1 10Z" />
                </svg>
              )}
              {pending ? (
                <ProgressRing player={player} />
              ) : (
                <span
                  className={cx(
                    "rounded-full ring-3 ring-offset-2 ring-offset-surface",
                    style.ring,
                  )}
                >
                  <Avatar
                    name={player.displayName}
                    url={player.avatarUrl}
                    size={place === 1 ? "md" : "sm"}
                  />
                </span>
              )}
              <span
                className={cx("max-w-full truncate text-sm font-semibold", isMe && "text-accent")}
              >
                {isMe ? "You" : player.displayName}
              </span>
              <span className="text-xs text-fg-muted tabular-nums">
                {pending
                  ? "still racing"
                  : `${player.result ? String(Math.round(player.result.wpm)) : "–"} wpm`}
              </span>
            </span>
            <div
              className={cx(
                "relative flex w-full origin-bottom animate-[tl-rise_0.6s_cubic-bezier(0.22,1,0.36,1)_both] items-center justify-center overflow-hidden rounded-t-lg text-2xl font-black shadow-inner",
                style.height,
                pending ? "bg-surface-muted text-fg-subtle" : style.tone,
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
  /** Race-again actions, the main one first (the ghost again, Quick Join, a new search, the lobby). */
  actions: FinishAction[];
  error: ReactNode;
}

export type FinishAction =
  { label: string; pending: boolean; onClick: () => void } | { label: string; href: string };

/**
 * The results screen: the player's place and numbers, their speed against the closest
 * rival, the podium, the full ranking with badges, and achievements the race unlocked.
 * Every number comes from the server's scored submissions and replayed keystrokes.
 */
/** Races whose finish was celebrated: the results are rebuilt when the race ends, once. */
const celebrated = new Set<string>();

export function RaceFinish({ room, me, title, actions, error }: RaceFinishProps) {
  const { user } = useAuth();
  // Results show as soon as the player is through; the others may still be racing.
  const live = room.state !== "FINISHED";
  const { preferences } = useTypingPreferences();
  const motion = useMotion(preferences.display);
  const placeKey = `${room.code}:${String(room.players.find((p) => p.username === me)?.place)}`;
  // Celebrate a place once: not again when the results are shown anew for the same race.
  const [fresh] = useState(() => !celebrated.has(placeKey));
  useEffect(() => {
    celebrated.add(placeKey);
  }, [placeKey]);
  const raceEffects = useAppearanceStore((state) => state.appearance.raceEffects);
  const experience = useAppearanceStore((state) => state.appearance.mode);
  const lowPower = useAppearanceStore((state) => state.lowPower);
  // The podium celebrations play by default: not in Focus mode or on a low-powered device,
  // and a hand-tuned setup keeps them only with Victory confetti on (Settings → Race).
  const celebrations =
    !lowPower &&
    (experience === "custom" ? raceEffects.includes("victory-confetti") : experience !== "focus");
  const racing = useMemo(
    () =>
      live
        ? room.players
            .filter((player) => player.result === null && player.outcome === null)
            .sort((a, b) => b.progress - a.progress)
        : [],
    [live, room.players],
  );
  // Placed first, then (mid-race) those still typing, then the unplaced.
  const ranked = useMemo(() => {
    const rank = (player: RacePlayer) =>
      player.place ??
      (racing.includes(player) ? 1000 + racing.indexOf(player) : Number.MAX_SAFE_INTEGER);
    return [...room.players].sort((a, b) => rank(a) - rank(b));
  }, [room.players, racing]);
  const mine = room.players.find((player) => player.username === me);
  const racers = room.players.length;
  const badges = resultBadges(room.players);
  const rated = room.players.some((player) => player.rating !== null);
  const language = LANGUAGES[room.settings.language].name;
  // Highlights once the standings are final (they can still change mid-race).
  const moments = live ? [] : raceMoments(room.players, me, language);
  const words = room.preview ? room.preview.trim().split(/\s+/).length : room.settings.wordCount;

  // Everyone else on the chart, best placed first, each in their own light colour.
  const others = ranked
    .filter((player) => player.username !== me && player.trace)
    .map((player, index) => ({
      label: `${player.displayName} (${player.place ? ordinal(player.place) : "–"})`,
      values: speedSeries(player.trace ?? []),
      color: OTHER_COLORS[index % OTHER_COLORS.length] ?? "#94a3b8",
    }));
  // The podium places' scores count up with their celebration (not with motion off).
  const counting = motion && fresh && mine?.result ? countSeconds(mine.place) : null;
  const guestSave = user?.isGuest === true && mine?.result !== undefined && mine.result !== null;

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
        enabled={motion !== null && fresh && celebrations}
      />
      <div
        className={cx(
          "flex flex-wrap items-center justify-between gap-4 px-5 py-5",
          (mine?.place ? HEADER_TONE[mine.place] : undefined) ?? "bg-surface-muted/60",
        )}
      >
        <div className="flex items-center gap-4">
          {mine?.place ? (
            <PlaceBadge place={mine.place} animate={motion !== null && fresh} />
          ) : (
            <span className="text-5xl font-black tracking-tight text-fg-muted">–</span>
          )}
          <div
            className="flex animate-[tl-fade-up_0.5s_ease-out_0.25s_both] flex-col"
            data-celebrate=""
          >
            <span className="text-2xl font-bold tracking-tight">
              {mine
                ? mine.place === null && racing.length > 0
                  ? "You're through: your place is decided when everyone finishes"
                  : finishHeadline(mine.place, racers)
                : "Race over"}
            </span>
            <span className="text-sm text-fg-muted">
              {title} · {language} · {racers} {racers === 1 ? "racer" : "racers"}
            </span>
            {room.source && (
              <span className="text-sm text-fg-muted">
                <span aria-hidden="true">📖 </span>
                You typed{" "}
                <cite className="font-medium text-fg not-italic">“{room.source.title}”</cite>
                {room.source.attribution && <> · {room.source.attribution}</>}
              </span>
            )}
            {/* While others still race, this line holds the highlights' place, so they
                replace it when the race ends instead of pushing the page down. */}
            {live && mine?.result && (
              <p className="mt-2 flex min-h-6 items-center text-xs text-fg-subtle">
                Highlights appear when everyone&apos;s through…
              </p>
            )}
            {moments.length > 0 && (
              <ul aria-label="Race highlights" className="mt-2 flex flex-wrap gap-1.5">
                {moments.map((moment, index) => (
                  <li
                    key={moment.key}
                    className={cx(
                      "flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                      moment.key === "best" || moment.key === "streak" || moment.key === "promoted"
                        ? "border-accent/50 bg-accent-soft text-accent"
                        : "border-border bg-surface/70 text-fg",
                      motion !== null && "animate-[tl-fade-up_0.45s_ease-out_both]",
                    )}
                    style={
                      motion !== null
                        ? { animationDelay: `${String(450 + index * 120)}ms` }
                        : undefined
                    }
                  >
                    <span aria-hidden="true">{moment.icon}</span>
                    {moment.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.map((action, index) => {
            const variant = index === 0 ? "primary" : "secondary";
            return "href" in action ? (
              <ButtonLink key={action.label} href={action.href} variant={variant}>
                {action.label}
              </ButtonLink>
            ) : (
              <Button
                key={action.label}
                variant={variant}
                pending={action.pending}
                onClick={action.onClick}
              >
                {action.label}
              </Button>
            );
          })}
        </div>
      </div>

      {mine?.result && (
        <div className="grid grid-cols-2 divide-x divide-y divide-border border-y border-border sm:grid-cols-5 sm:divide-y-0">
          <Stat
            label="Speed"
            value={
              <CountUp
                value={Math.round(mine.result.wpm)}
                seconds={counting ?? 0}
                animate={counting !== null}
              />
            }
            unit="wpm"
          />
          <Stat
            label="Accuracy"
            value={
              <CountUp
                value={Math.round(mine.result.accuracy)}
                seconds={counting ?? 0}
                animate={counting !== null}
              />
            }
            unit="%"
          />
          <Stat
            label="Time"
            value={shortTime(mine.result.durationMs / 1000, { unit: "" })}
            unit={mine.result.durationMs < 59_500 ? "s" : undefined}
          />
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
                  <DivisionBadge rating={mine.rating.after} progress className="mt-1.5" />
                </>
              ) : (
                words
              )
            }
          />
        </div>
      )}

      <div className="flex flex-col gap-6 p-5">
        {guestSave && mine.result && (
          // On phones the button goes on its own full-width line, so the text keeps the
          // width beside the icon instead of being squeezed between icon and button.
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-lg text-accent-fg"
            >
              🏆
            </span>
            <span className="flex min-w-0 flex-1 basis-48 flex-col">
              <span className="font-semibold">
                {mine.place === 1
                  ? "Save your victory"
                  : mine.place
                    ? `Save your ${ordinal(mine.place)} place and your ${String(Math.round(mine.result.wpm))} wpm`
                    : `Save your ${String(Math.round(mine.result.wpm))} wpm`}
              </span>
              <span className="text-sm text-fg-muted">
                Create a free account and this race is kept under your own name instead of{" "}
                {mine.displayName}.
              </span>
            </span>
            <ButtonLink
              href={`/signup?next=${encodeURIComponent("/race")}`}
              className="w-full sm:w-auto"
            >
              Create account
            </ButtonLink>
          </div>
        )}
        {mine && mine.achievements.length > 0 && (
          <EarnedRewards
            key={mine.achievements.map((a) => a.code).join(",")}
            achievements={mine.achievements}
            progression={null}
          />
        )}

        {mine?.trace && mine.result && (
          <SpeedChart
            mine={{ label: "You", values: speedSeries(mine.trace), color: "var(--tl-accent)" }}
            raw={rawSpeedSeries(mine.trace)}
            others={others}
            average={Math.round(mine.result.wpm)}
          />
        )}

        <Podium players={room.players} me={me} racing={racing} />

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
                        {player.virtual && <VirtualBadge virtual={player.virtual} />}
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
                      {player.result ? (
                        <>
                          {shortTime(player.result.durationMs / 1000, { unit: " s" })}
                          {/* Reached the end, but on too many wrong words to count as a finish. */}
                          {player.finished && !player.result.completed && (
                            <span className="block text-xs text-error/90 italic">
                              too many wrong words to finish
                            </span>
                          )}
                        </>
                      ) : racing.includes(player) ? (
                        <span className="text-fg-muted italic">
                          still racing · {Math.round(player.progress * 100)}%
                        </span>
                      ) : player.outcome ? (
                        <span className="text-fg-muted italic">
                          {player.outcome === "LEFT"
                            ? "left the race"
                            : OUTCOME_LABELS[player.outcome]}
                        </span>
                      ) : (
                        "–"
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-end tabular-nums">{player.races ?? "–"}</td>
                    {rated && (
                      <td className="px-2 py-2.5 text-end tabular-nums">
                        {player.rating ? (
                          <>
                            <DivisionBadge
                              rating={player.rating.after}
                              className="me-1.5 align-middle"
                            />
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
            {live
              ? `${String(racing.length)} still racing: places can change until everyone is through.`
              : room.tournament
                ? "Tournament match: the winner goes through to the next round."
                : room.visibility === "MATCH"
                  ? "Ranked race: ratings change with every result."
                  : room.practice
                    ? "Ghost race: only your own result is saved. Beat your best and it becomes your next ghost."
                    : "Everyone is through."}
          </span>
          {!live && (
            <Link
              href={`/race/results/${room.competitionId}`}
              className="text-accent hover:underline"
            >
              Saved results
            </Link>
          )}
        </p>
      </div>
    </section>
  );
}

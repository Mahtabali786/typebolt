"use client";

import type { RacePlayer } from "@typinglab/shared";
import type { ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cx } from "@/lib/cx";

import { ordinal } from "../lib/race";
import { useRacerCursors, useTrackMode, useWideScreen, type TrackMode } from "../lib/view-prefs";

const MODES: readonly { value: TrackMode; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "lanes", label: "Lanes" },
  { value: "compact", label: "Text only" },
];
/** Auto shows lanes up to this many racers on a wide screen, and one shared bar beyond it. */
const AUTO_LANES_MAX = 8;

/** Where a racer's marker sits on the track: 0 at the start line, 1 at the flag. */
const offset = (progress: number) =>
  `calc(${String(Math.min(1, Math.max(0, progress)) * 100)}% - ${String(progress * 1.75)}rem)`;

function Flag() {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 end-0 w-4 rounded-e-full opacity-60"
      style={{
        backgroundImage: "repeating-conic-gradient(var(--tl-fg) 0% 25%, transparent 0% 50%)",
        backgroundSize: "8px 8px",
      }}
    />
  );
}

function Lane({ player, me, racing }: { player: RacePlayer; me: boolean; racing: boolean }) {
  const left = player.outcome === "LEFT";
  return (
    <li
      className={cx(
        "grid grid-cols-[2rem_minmax(0,9rem)_1fr_4.5rem] items-center gap-3 py-1",
        left && "opacity-50",
      )}
    >
      <span className="text-center text-sm font-semibold tabular-nums">
        {racing && player.position ? ordinal(player.position) : "–"}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 text-sm">
        <span className={cx("truncate", me ? "font-semibold text-accent" : "font-medium")}>
          {me ? "You" : player.displayName}
        </span>
        {!player.connected && !left && (
          <span className="shrink-0 text-xs text-warning" title="Reconnecting">
            ●
          </span>
        )}
      </span>
      <div
        role="progressbar"
        aria-label={`${player.displayName}'s progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(player.progress * 100)}
        className={cx(
          "relative h-7 rounded-full border bg-surface-muted",
          me ? "border-accent/50" : "border-border",
        )}
      >
        <span
          aria-hidden="true"
          className="absolute inset-x-4 top-1/2 border-t border-dashed border-fg-subtle/40"
        />
        <Flag />
        <span
          className="absolute top-0 transition-[left] duration-500 ease-out"
          style={{ left: offset(player.progress) }}
        >
          <span
            className={cx(
              "block size-7 overflow-hidden rounded-full ring-2",
              player.finished ? "ring-success" : me ? "ring-accent" : "ring-surface",
            )}
          >
            <Avatar name={player.displayName} url={player.avatarUrl} size="xs" />
          </span>
        </span>
      </div>
      <span className="text-end text-xs text-fg-muted tabular-nums">
        {player.rejected ? (
          <span className="text-warning">Unverified</span>
        ) : left ? (
          "Left"
        ) : !racing && player.ready ? (
          <span className="font-medium text-success">Ready</span>
        ) : (
          <>
            <span className="text-lg font-semibold text-fg">{player.wpm}</span> wpm
          </>
        )}
      </span>
    </li>
  );
}

/** Many racers: one shared track with everyone's marker, and the leaders listed below. */
function CompactTrack({
  players,
  me,
  racing,
}: {
  players: RacePlayer[];
  me: string | undefined;
  racing: boolean;
}) {
  const mine = players.find((player) => player.username === me);
  const leaders = players.filter((player) => player.outcome !== "LEFT").slice(0, 3);
  return (
    <div className="flex flex-col gap-2">
      <div
        className="relative h-8 rounded-full border border-border bg-surface-muted"
        aria-hidden="true"
      >
        <Flag />
        {players.map((player) => (
          <span
            key={player.username}
            title={`${player.displayName}: ${String(player.wpm)} wpm`}
            className={cx(
              "absolute top-1/2 size-3 -translate-y-1/2 rounded-full transition-[left] duration-500",
              player.username === me ? "z-10 size-4 bg-accent ring-2 ring-surface" : "bg-fg-subtle",
              player.finished && player.username !== me && "bg-success",
            )}
            style={{
              left: `calc(${String(player.progress * 100)}% - ${String(player.progress)}rem)`,
            }}
          />
        ))}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted tabular-nums">
        {mine && (
          <span>
            You{" "}
            <span className="font-semibold text-accent">
              {racing && mine.position ? ordinal(mine.position) : "–"}
            </span>{" "}
            · <span className="font-semibold text-fg">{mine.wpm}</span> wpm
          </span>
        )}
        {racing &&
          leaders.map((player) => (
            <span key={player.username}>
              {player.position ? ordinal(player.position) : "–"} {player.displayName}{" "}
              <span className="font-semibold text-fg">{player.wpm}</span>
            </span>
          ))}
      </p>
    </div>
  );
}

interface RaceTrackProps {
  players: RacePlayer[];
  me: string | undefined;
  /** During and after the race racers are ordered by live position; before it, by arrival. */
  racing: boolean;
  /** Extra controls at the end of the control row (the display settings gear). */
  controls?: ReactNode;
}

/**
 * Everyone's progress towards the flag: a lane per racer, or one shared track for a crowd.
 * Progress, speed and position all come from the server's replay of each racer's keystrokes.
 */
export function RaceTrack({ players, me, racing, controls }: RaceTrackProps) {
  const [mode, choose] = useTrackMode();
  const [cursors, setCursors] = useRacerCursors();
  const wide = useWideScreen();
  const ordered = racing
    ? [...players].sort(
        (a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER),
      )
    : players;
  const lanes = mode === "lanes" || (mode === "auto" && wide && players.length <= AUTO_LANES_MAX);
  return (
    <section aria-label="Racers" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          aria-pressed={cursors === "on"}
          title="Shows the closest racers as cursors in the text"
          onClick={() => {
            setCursors(cursors === "on" ? "off" : "on");
          }}
          className={cx(
            "rounded-full border px-3 py-1 text-xs font-medium",
            cursors === "on"
              ? "border-accent/40 bg-accent-soft text-accent"
              : "border-border text-fg-muted hover:text-fg",
          )}
        >
          Cursors
        </button>
        <span className="text-xs text-fg-subtle">lanes</span>
        <SegmentedControl label="Track layout" options={MODES} value={mode} onChange={choose} />
        {controls}
      </div>
      {lanes ? (
        <ol className="flex flex-col">
          {ordered.map((player) => (
            <Lane
              key={player.username}
              player={player}
              me={player.username === me}
              racing={racing}
            />
          ))}
        </ol>
      ) : (
        <CompactTrack players={ordered} me={me} racing={racing} />
      )}
    </section>
  );
}

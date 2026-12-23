"use client";

import type { RaceEffectOption, RacePlayer, TypingDisplay } from "@typinglab/shared";
import type { CSSProperties, ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import { GuestBadge } from "@/features/auth/components/user-menu";

import { VirtualBadge } from "./virtual-badge";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { useMotion } from "@/features/typing/lib/motion";
import { cx } from "@/lib/cx";
import { useAppearanceStore } from "@/stores/appearance-store";

import { ordinal, playerColor } from "../lib/race";
import { useRacerGlide } from "../lib/racer-glide";
import { useRacerCursors, useTrackMode, useWideScreen, type TrackMode } from "../lib/view-prefs";
import { RaceCharacterFigure, type CharacterPose } from "./race-character";

const MODES: readonly { value: TrackMode; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "lanes", label: "Lanes" },
  { value: "compact", label: "Compact" },
];
/** Auto shows lanes up to this many racers on a wide screen, and one shared bar beyond it. */
const AUTO_LANES_MAX = 8;

const clamp = (progress: number) => Math.min(1, Math.max(0, progress));

/**
 * A marker's travel along its track, in the track's own width (container query units), from
 * the start line to the flag. `--p` (0–1) is driven every frame by `useRacerGlide`.
 */
const travel = (marker: string) => `translateX(calc(var(--p) * (100cqw - ${marker})))`;

/** The light a finished lane gets: its medal colour, or the accent beyond the podium. */
const LIT: Record<number, string> = {
  1: "var(--tl-gold)",
  2: "var(--tl-silver)",
  3: "var(--tl-bronze)",
};

const FINISH_CHIP: Record<number, string> = {
  1: "bg-gold text-gold-ink",
  2: "bg-silver text-silver-ink",
  3: "bg-bronze text-bronze-ink",
};

/** How the track draws racers on this screen (the viewer's own settings). */
interface TrackLook {
  display: TypingDisplay;
  /** Race effects from Settings → Appearance. */
  effects: readonly RaceEffectOption[];
  /** Motion off or reduced motion: still poses, positions set without gliding. */
  still: boolean;
}

function Flag() {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 end-0 w-5 rounded-e-xl opacity-40"
      style={{
        backgroundImage: "repeating-conic-gradient(var(--tl-fg) 0% 25%, transparent 0% 50%)",
        backgroundSize: "7px 7px",
      }}
    />
  );
}

/** Sprint closes on each racer's position faster; the others ease as usual. */
const glideEase = (display: TypingDisplay) => (display.raceAnimation === "sprint" ? 60 : 110);

function poseOf(player: RacePlayer, racing: boolean): CharacterPose {
  if (player.finished) return player.place === 1 ? "win" : "idle";
  if (racing && player.outcome !== "LEFT" && player.progress > 0 && player.progress < 1) {
    return "run";
  }
  return "idle";
}

function Lane({
  player,
  place,
  me,
  racing,
  look,
}: {
  player: RacePlayer;
  /** Live place, shown from the start (see `placeOf`). */
  place: number;
  me: boolean;
  racing: boolean;
  look: TrackLook;
}) {
  const left = player.outcome === "LEFT";
  const percent = Math.round(clamp(player.progress) * 100);
  const glide = useRacerGlide<HTMLDivElement>(
    clamp(player.progress),
    racing,
    look.still || look.display.raceAnimation === "instant",
    glideEase(look.display),
  );
  const { display } = look;
  // Your own character follows your settings at once; others race as they chose.
  const character = me ? display.raceCharacter : player.character;
  // Others' colourways come checked by the server; your own follows your settings.
  const skin = me ? display.raceSkin : player.skin;
  const color = playerColor(player.displayName);
  return (
    <li
      className={cx(
        "grid grid-cols-[1.75rem_minmax(0,8.5rem)_1fr_4.5rem] items-center gap-3 rounded-xl px-2 py-1 sm:grid-cols-[2rem_minmax(0,10rem)_1fr_5rem]",
        me && "bg-accent-soft/70",
        left && "opacity-50",
      )}
    >
      <span
        className={cx(
          "text-center text-sm font-bold tabular-nums",
          me ? "text-accent" : "text-fg-muted",
        )}
      >
        {racing && !left ? ordinal(place) : "–"}
      </span>
      <span className="flex min-w-0 items-center gap-2 leading-tight">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-1.5 text-sm">
            {player.isHost && (
              <span title="Host" aria-label="Host" className="text-xs">
                👑
              </span>
            )}
            <span className={cx("truncate", me ? "font-semibold text-accent" : "font-medium")}>
              {me ? "You" : player.displayName}
            </span>
            {player.guest && <GuestBadge />}
            {/* Bots race like anyone else; only a ghost (a past run) is marked. */}
            {player.virtual?.kind === "ghost" && <VirtualBadge virtual={player.virtual} />}
            {!player.connected && !left && !player.result && (
              <span
                className="size-1.5 shrink-0 animate-pulse rounded-full bg-warning"
                title="Reconnecting"
              />
            )}
          </span>
          <span className="text-[11px] text-fg-muted tabular-nums">
            {left
              ? "Left the race"
              : player.finished
                ? player.place
                  ? `Finished ${ordinal(player.place)}`
                  : "Finished"
                : racing
                  ? player.out
                    ? `Out at ${String(percent)}%`
                    : `${String(percent)}%`
                  : (player.virtual?.label ?? "In the room")}
          </span>
        </span>
      </span>
      <div
        ref={glide}
        role="progressbar"
        aria-label={`${player.displayName}'s progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className={cx(
          "@container relative h-12 rounded-xl bg-surface-muted ring-1 ring-border ring-inset",
          player.finished && look.effects.includes("finish-illumination") && "rt-finish-lit",
        )}
        style={
          {
            "--p": clamp(player.progress),
            "--lit": LIT[player.place ?? 0] ?? "var(--tl-accent)",
          } as CSSProperties
        }
      >
        {racing && !look.still && look.effects.includes("racing-grid") && (
          <span aria-hidden="true" className="rt-grid" />
        )}
        {/* The running surface: a lane line near the bottom, where the feet land. */}
        <span
          aria-hidden="true"
          className="absolute inset-x-5 bottom-[0.45rem] border-t border-dashed border-fg-subtle/30"
        />
        <Flag />
        {display.raceTrail && (
          <span
            aria-hidden="true"
            className="absolute inset-y-1.5 start-1 origin-left rounded-lg"
            style={{
              width: "calc(100% - 0.5rem)",
              transform: "scaleX(var(--p))",
              background: `linear-gradient(to right, transparent, color-mix(in srgb, ${color} ${me ? "32%" : "22%"}, transparent))`,
            }}
          />
        )}
        <span
          className={cx(
            "absolute start-1 bottom-0.5 will-change-transform",
            // A ghost is a see-through replay.
            player.virtual?.kind === "ghost" && "opacity-55 saturate-50",
          )}
          style={{ transform: travel("3rem") }}
        >
          {look.effects.includes("avatar-glow") && (
            <span
              aria-hidden="true"
              className="rt-avatar-glow"
              style={{ "--glow": color } as CSSProperties}
            />
          )}
          <RaceCharacterFigure
            character={character}
            skin={skin}
            name={player.displayName}
            avatarUrl={player.avatarUrl}
            pose={poseOf(player, racing)}
            wpm={player.wpm}
            animation={look.still ? "minimal" : display.raceAnimation}
            dust={display.raceDust && display.particleEffects}
            speedLines={display.raceSpeedLines}
            size={2.75}
            className={cx(left && "grayscale")}
          />
          {player.finished && (
            <span
              className={cx(
                "absolute -end-1 -top-0.5 flex size-4 items-center justify-center rounded-full text-[9px] font-bold ring-2 ring-surface",
                (player.place === null ? undefined : FINISH_CHIP[player.place]) ??
                  "bg-success text-white",
              )}
            >
              {player.place ?? "✓"}
            </span>
          )}
        </span>
      </div>
      <span className="text-end text-xs text-fg-muted tabular-nums">
        {player.rejected ? (
          <span className="text-warning">Unverified</span>
        ) : left ? (
          "Left"
        ) : (
          <>
            <span className={cx("text-lg font-bold", me ? "text-accent" : "text-fg")}>
              {player.wpm}
            </span>{" "}
            wpm
          </>
        )}
      </span>
    </li>
  );
}

/** One racer on the shared track for crowds. */
function CompactMarker({
  player,
  me,
  leader,
  racing,
  look,
}: {
  player: RacePlayer;
  me: boolean;
  /** In the lead: wears a crown. */
  leader: boolean;
  racing: boolean;
  look: TrackLook;
}) {
  const color = me ? "var(--tl-accent)" : playerColor(player.displayName);
  const moving = racing && !player.finished && player.outcome !== "LEFT" && player.wpm > 0;
  const glide = useRacerGlide<HTMLSpanElement>(
    clamp(player.progress),
    racing,
    look.still || look.display.raceAnimation === "instant",
    glideEase(look.display),
  );
  return (
    <span
      ref={glide}
      title={`${me ? "You" : player.displayName}: ${String(player.wpm)} wpm`}
      className={cx("@container absolute inset-x-1 bottom-0.5", me && "z-10")}
      style={{ "--p": clamp(player.progress) } as CSSProperties}
    >
      <span
        className={cx(
          "relative block w-fit will-change-transform",
          // A ghost is a see-through replay, here too.
          player.virtual?.kind === "ghost" && "opacity-55 saturate-50",
        )}
        style={{ transform: travel("2rem") }}
      >
        {/* A streak behind the racer, longer the faster they type. */}
        {moving && !look.still && (
          <span
            className="rt-streak"
            style={
              {
                "--c": color,
                width: `${String(Math.min(72, 12 + player.wpm * 0.5))}px`,
              } as CSSProperties
            }
          />
        )}
        {leader && <span className="rt-crown">👑</span>}
        <RaceCharacterFigure
          character={me ? look.display.raceCharacter : player.character}
          skin={me ? look.display.raceSkin : player.skin}
          name={player.displayName}
          avatarUrl={player.avatarUrl}
          pose={poseOf(player, racing)}
          wpm={player.wpm}
          animation={look.still ? "minimal" : look.display.raceAnimation}
          dust={look.display.raceDust && look.display.particleEffects}
          speedLines={look.display.raceSpeedLines}
          size={me ? 2.25 : 2}
          className={cx(me && "drop-shadow-[0_0_6px_var(--tl-accent)]")}
        />
      </span>
    </span>
  );
}

/**
 * A racer's place from the very start: the server's live position once they've typed, and
 * before that behind everyone who has one or has got further (racers level share a place).
 */
export function placeOf(player: RacePlayer, players: readonly RacePlayer[]): number {
  if (player.position) return player.position;
  return (
    1 +
    players.filter(
      (other) =>
        other !== player &&
        other.outcome !== "LEFT" &&
        (other.position !== null || other.progress > player.progress),
    ).length
  );
}

/** Many racers: one shared track with everyone's character, and the leaders listed below. */
function CompactTrack({
  players,
  me,
  racing,
  look,
  controls,
}: {
  players: RacePlayer[];
  me: string | undefined;
  racing: boolean;
  look: TrackLook;
  /** The view controls, at the end of the standings line (no row of their own). */
  controls?: ReactNode;
}) {
  const mine = players.find((player) => player.username === me);
  const running = players.filter((player) => player.outcome !== "LEFT");
  const leader = racing ? running[0] : undefined;
  // You have your own entry: the list shows the three best of the others.
  const leaders = running.filter((player) => player.username !== me).slice(0, 3);
  return (
    <div className="flex flex-col gap-1.5">
      <div
        className="rt-strip relative h-12 overflow-hidden rounded-xl ring-1 ring-border ring-inset"
        aria-hidden="true"
      >
        <span className="rt-ground" data-running={racing && !look.still ? "" : undefined} />
        <span className="rt-flag absolute inset-y-0 end-0 w-5">
          <Flag />
        </span>
        {players.map((player) => (
          <CompactMarker
            key={player.username}
            player={player}
            me={player.username === me}
            leader={player.username === leader?.username && player.wpm > 0}
            racing={racing}
            look={look}
          />
        ))}
      </div>
      <div
        className={cx(
          "flex items-center gap-x-4 text-xs text-fg-muted tabular-nums",
          // While typing: one line of fixed height, so the text below never moves; with the
          // controls (lobby, results) it may wrap.
          controls ? "min-h-6 flex-wrap gap-y-1" : "h-6 overflow-hidden whitespace-nowrap",
        )}
      >
        {mine && (
          <span className="flex items-center gap-1.5">
            <span className="font-semibold text-accent">
              You {racing ? ordinal(placeOf(mine, players)) : "–"}
            </span>
            · <span className="font-semibold text-fg">{mine.wpm}</span> wpm
          </span>
        )}
        {racing &&
          leaders.map((player) => (
            <span key={player.username} className="flex items-center gap-1.5">
              <Avatar name={player.displayName} url={player.avatarUrl} size="2xs" />
              {ordinal(placeOf(player, players))} {player.displayName}{" "}
              {player.virtual && <VirtualBadge virtual={player.virtual} />}
              <span className="font-semibold text-fg">{player.wpm}</span>
            </span>
          ))}
        {controls && <span className="ms-auto flex flex-wrap items-center gap-2">{controls}</span>}
      </div>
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
  /**
   * The race is counting down or on: Auto shows the one compact track, so the text stays
   * high on the screen, and the controls share its standings line.
   */
  live?: boolean;
  /** The view controls are shown elsewhere (beside the race's own stats): none here. */
  controlsElsewhere?: boolean;
}

/**
 * The race view's own controls, small: racer carets in the text, the track layout, and
 * whatever the page adds (reactions, the display settings).
 */
export function RaceViewControls({ extra }: { extra?: ReactNode }) {
  const [mode, choose] = useTrackMode();
  const [cursors, setCursors] = useRacerCursors();
  return (
    <span className="flex flex-wrap items-center justify-end gap-1.5 select-none">
      <button
        type="button"
        aria-pressed={cursors === "on"}
        title="Shows every racer as a caret in the text"
        onClick={() => {
          setCursors(cursors === "on" ? "off" : "on");
        }}
        className={cx(
          "rounded-full border px-2 py-0.5 text-[11px] font-medium",
          cursors === "on"
            ? "border-accent/40 bg-accent-soft text-accent"
            : "border-border text-fg-muted hover:text-fg",
        )}
      >
        Racer carets
      </button>
      <SegmentedControl
        label="Track layout"
        options={MODES}
        value={mode}
        onChange={choose}
        size="xs"
      />
      {extra}
    </span>
  );
}

/**
 * Everyone's progress towards the flag: a lane per racer, or one shared track for a crowd.
 * Progress, speed and position all come from the server's replay of each racer's keystrokes;
 * between its updates each racer glides at their measured speed.
 */
export function RaceTrack({
  players,
  me,
  racing,
  controls,
  live = false,
  controlsElsewhere = false,
}: RaceTrackProps) {
  const [mode] = useTrackMode();
  const wide = useWideScreen();
  const { preferences } = useTypingPreferences();
  const motion = useMotion(preferences.display);
  const effects = useAppearanceStore((state) => state.appearance.raceEffects);
  const look: TrackLook = { display: preferences.display, effects, still: motion === null };
  const ordered = racing
    ? [...players].sort((a, b) => placeOf(a, players) - placeOf(b, players))
    : players;
  const lanes =
    mode === "lanes" || (mode === "auto" && !live && wide && players.length <= AUTO_LANES_MAX);
  const viewControls = <RaceViewControls extra={controls} />;
  return (
    <section aria-label="Racers" className="flex flex-col gap-2">
      {lanes && !controlsElsewhere && (
        <div className="flex flex-wrap items-center justify-end gap-3">{viewControls}</div>
      )}
      {lanes ? (
        <ol className="flex flex-col gap-0.5">
          {ordered.map((player) => (
            <Lane
              key={player.username}
              player={player}
              place={placeOf(player, players)}
              me={player.username === me}
              racing={racing}
              look={look}
            />
          ))}
        </ol>
      ) : (
        <CompactTrack
          players={ordered}
          me={me}
          racing={racing}
          look={look}
          controls={controlsElsewhere ? undefined : viewControls}
        />
      )}
    </section>
  );
}

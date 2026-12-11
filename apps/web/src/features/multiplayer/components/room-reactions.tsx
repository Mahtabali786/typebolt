"use client";

import { RACE_EMOTES, type RaceEmote, type RacePlayer } from "@typinglab/shared";
import { useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { cx } from "@/lib/cx";

import type { ShownEmote } from "../hooks/use-room-emotes";

/** The reactions a racer can send: shown in the lobby and once they're through. */
export function EmoteBar({ onSend }: { onSend: (emote: RaceEmote) => Promise<unknown> }) {
  const [cooling, setCooling] = useState(false);
  return (
    <div role="group" aria-label="Send a reaction" className="flex items-center gap-0.5">
      {RACE_EMOTES.map((emote) => (
        <button
          key={emote}
          type="button"
          disabled={cooling}
          aria-label={emote === "gg" ? "Good game" : `React ${emote}`}
          onClick={() => {
            setCooling(true);
            void onSend(emote)
              .catch(() => undefined)
              .finally(() => {
                window.setTimeout(() => {
                  setCooling(false);
                }, 900);
              });
          }}
          className={cx(
            "flex h-8 min-w-8 items-center justify-center rounded-full px-1.5 text-base transition-transform hover:scale-125 disabled:opacity-40 disabled:hover:scale-100",
            emote === "gg" && "text-xs font-bold text-fg-muted",
          )}
        >
          {emote}
        </button>
      ))}
    </div>
  );
}

/**
 * Reactions from the room, rising and fading at the bottom of the screen, each with its
 * sender. Announced politely to screen readers.
 */
export function ReactionFeed({
  shown,
  players,
  me,
}: {
  shown: ShownEmote[];
  players: RacePlayer[];
  me: string | undefined;
}) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 flex-col-reverse items-center gap-1.5"
    >
      {shown.map((item) => {
        const player = players.find((entry) => entry.username === item.username);
        const name = item.username === me ? "You" : (player?.displayName ?? item.username);
        return (
          <span
            key={item.id}
            className="flex animate-[tl-reaction_2.6s_ease-out_both] items-center gap-2 rounded-full border border-border bg-surface/90 py-1 ps-1 pe-3 text-sm shadow-lg backdrop-blur"
          >
            <Avatar
              name={player?.displayName ?? item.username}
              url={player?.avatarUrl ?? null}
              size="xs"
            />
            <span className="font-medium">{name}</span>
            <span className={item.emote === "gg" ? "text-xs font-bold" : "text-lg leading-none"}>
              {item.emote}
            </span>
          </span>
        );
      })}
    </div>
  );
}

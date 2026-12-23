"use client";

import type { RacePlayer } from "@typinglab/shared";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import { cx } from "@/lib/cx";

import { playerColor } from "../lib/race";

interface Caret {
  username: string;
  name: string;
  color: string;
  x: number;
  y: number;
  height: number;
  done: boolean;
  /** Near the right edge: the name reaches back from the caret, to stay inside the box. */
  back: boolean;
}

/** Room a name needs to the right of its caret (px); names are cut off at this width. */
const NAME_ROOM = 128;

/**
 * The race text as spectators see it: every racer's caret moving through it (from the
 * server's replay of their keystrokes, a few times a second), each in their colour with
 * their name above it, and the text the leader has passed shown brighter. The whole text is
 * on screen from the start. Racers at the same place overlap, names and carets alike, and
 * part again as one pulls ahead.
 */
export function WatchText({ text, players }: { text: string; players: RacePlayer[] }) {
  const body = useRef<HTMLDivElement>(null);
  const [carets, setCarets] = useState<Caret[]>([]);
  const chars = useMemo(() => Array.from(text), [text]);

  const racing = players.filter((player) => player.outcome !== "LEFT");
  const index = (player: RacePlayer) =>
    Math.min(chars.length, Math.round(Math.max(0, Math.min(1, player.typed)) * chars.length));
  const lead = racing.reduce((most, player) => Math.max(most, index(player)), 0);
  const key = racing.map((player) => `${player.username}:${String(index(player))}`).join(",");

  // Each caret sits at the left edge of its next character (or after the last one).
  useLayoutEffect(() => {
    const element = body.current;
    if (!element) return;
    const place = () => {
      const origin = element.getBoundingClientRect();
      const spans = element.querySelectorAll<HTMLElement>("[data-i]");
      const at = (position: number) => {
        const span = spans[Math.min(position, spans.length - 1)];
        if (!span) return { x: 0, y: 0, height: 0 };
        const rect = span.getBoundingClientRect();
        return {
          x: (position >= spans.length ? rect.right : rect.left) - origin.left,
          y: rect.top - origin.top,
          height: rect.height,
        };
      };
      setCarets(
        racing.map((player) => {
          const place = at(index(player));
          return {
            username: player.username,
            name: player.displayName,
            color: playerColor(player.displayName),
            done: player.finished || player.result !== null,
            back: place.x + NAME_ROOM > origin.width,
            ...place,
          };
        }),
      );
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
    // `key` covers every racer's position; `racing` itself is a new array each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, text]);

  return (
    <section
      aria-label="Race text"
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6"
    >
      {/* Lines far enough apart for a name between them. */}
      <div
        ref={body}
        className="relative font-mono text-lg leading-[2.4em] break-words whitespace-pre-wrap text-fg-subtle sm:text-2xl"
      >
        {chars.map((char, position) => (
          <span
            // The text never changes during the race: positions are stable keys.
            key={position}
            data-i={position}
            className={position < lead ? "text-fg" : undefined}
          >
            {char}
          </span>
        ))}
        {carets.map((caret) => (
          <span
            key={caret.username}
            aria-hidden="true"
            data-caret=""
            className={cx(
              "pointer-events-none absolute top-0 left-0 transition-transform duration-300 ease-linear",
              caret.done && "opacity-50",
            )}
            style={{
              transform: `translate(${String(caret.x)}px, ${String(caret.y)}px)`,
              height: caret.height,
            }}
          >
            <span
              className="absolute top-0 left-[-1px] block h-full w-[3px] rounded-full"
              style={{ background: caret.color, boxShadow: `0 0 10px ${caret.color}` }}
            />
            <span
              data-name=""
              className={cx(
                "absolute bottom-full mb-0.5 max-w-32 truncate rounded-md px-1.5 py-px font-sans text-[10px] leading-tight font-semibold text-white",
                caret.back ? "right-[-2px]" : "left-[-1px]",
              )}
              style={{ background: caret.color }}
            >
              {caret.name}
            </span>
          </span>
        ))}
      </div>
      <p className="sr-only">
        {racing
          .map((player) => `${player.displayName} ${String(Math.round(player.progress * 100))}%`)
          .join(", ")}
      </p>
    </section>
  );
}

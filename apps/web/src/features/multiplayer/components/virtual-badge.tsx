import type { RacePlayer } from "@typinglab/shared";

/**
 * "Ghost" beside a past run racing with you, with whose run it is on hover. Other computer
 * racers carry no mark. Neither is ever stored with the race.
 */
export function VirtualBadge({ virtual }: { virtual: NonNullable<RacePlayer["virtual"]> }) {
  // Computer racers race like anyone else: only a ghost (a past run) is marked.
  if (virtual.kind !== "ghost") return null;
  return (
    <span
      title={virtual.label}
      className="rounded border border-dashed border-accent/60 px-1 py-px text-[9px] font-semibold tracking-wide text-accent uppercase"
    >
      Ghost
    </span>
  );
}

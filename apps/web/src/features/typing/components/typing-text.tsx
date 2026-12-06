import type { CharState, EngineSnapshot } from "@typinglab/shared";

const STATE_CLASS: Record<CharState, string> = {
  correct: "text-fg",
  incorrect: "text-error",
  pending: "text-warning",
  untyped: "text-fg-subtle",
  missed: "text-fg-subtle underline decoration-error decoration-2 underline-offset-4",
  extra: "text-error/60",
};

function Caret() {
  return (
    <span aria-hidden="true" className="relative inline-block w-0">
      <span className="absolute -start-px top-[0.15em] h-[1.1em] w-0.5 animate-pulse rounded-full bg-accent" />
    </span>
  );
}

/**
 * Renders the engine snapshot: one span per character, coloured by state, with the caret at
 * the cursor. `dir="auto"` follows the text's script, so Urdu lays out right-to-left.
 */
export function TypingText({
  snapshot,
  composition,
  maxWords = 120,
}: {
  snapshot: EngineSnapshot;
  composition: string | null;
  maxWords?: number;
}) {
  const { cursor, status } = snapshot;
  // Render a window around the cursor so very long time-mode texts stay cheap.
  const start = Math.max(0, cursor.word - 20);
  const visible = snapshot.words.slice(start, start + maxWords);

  return (
    <div
      dir="auto"
      className="font-mono text-2xl leading-[1.9] tracking-wide break-words select-none"
    >
      {visible.map((word, offset) => {
        const index = start + offset;
        const isCurrent = index === cursor.word && status !== "finished";
        return (
          <span key={index} className="me-[0.6em] inline-block">
            {word.chars.map((char, position) => (
              <span key={position}>
                {isCurrent && position === cursor.char && (
                  <>
                    {composition && <span className="text-fg-muted underline">{composition}</span>}
                    <Caret />
                  </>
                )}
                <span className={STATE_CLASS[char.state]}>
                  {char.char === "\n" ? "↵" : char.char}
                </span>
              </span>
            ))}
            {isCurrent && cursor.char >= word.chars.length && (
              <>
                {composition && <span className="text-fg-muted underline">{composition}</span>}
                <Caret />
              </>
            )}
          </span>
        );
      })}
    </div>
  );
}

"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

import { useWordsQuery } from "../api";

const PREVIEW_WORD_COUNT = 24;

/** Read-only sample of server-generated test text, rendered in the typing face. */
export function WordsPreview() {
  const [seed, setSeed] = useState(1);
  const words = useWordsQuery({ language: "en", count: PREVIEW_WORD_COUNT, seed });

  return (
    <section className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-[0_20px_50px_-30px_rgb(0_0_0/0.35)]">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">English 200 · seed {seed}</h2>
        <Button
          variant="ghost"
          className="h-8 px-3 text-xs"
          onClick={() => {
            setSeed((current) => current + 1);
          }}
        >
          Shuffle
        </Button>
      </div>
      <p
        className="mt-4 min-h-24 font-mono text-lg leading-relaxed tracking-wide text-fg"
        aria-live="polite"
      >
        {words.isPending && <span className="text-fg-subtle">Loading words…</span>}
        {words.isError && <span className="text-error">Could not reach the API.</span>}
        {words.data?.words.join(" ")}
      </p>
    </section>
  );
}

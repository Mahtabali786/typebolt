import { APP_NAME, publicResultCardSchema, type PublicResultCard } from "@typinglab/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Logo } from "@/components/logo";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { SHARE_IMAGE } from "@/features/seo/metadata";
import { fetchPublic } from "@/lib/server-api";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One request per render, shared by the page and its metadata. */
const loadCard = cache(async (attemptId: string): Promise<PublicResultCard | null> =>
  UUID.test(attemptId) ? fetchPublic(`/share/results/${attemptId}`, publicResultCardSchema) : null,
);

export async function generateMetadata({ params }: PageProps<"/r/[attemptId]">): Promise<Metadata> {
  const card = await loadCard((await params).attemptId);
  if (!card) return { title: "Result not found" };
  const title = `${String(Math.round(card.wpm))} wpm · ${card.typist.displayName}`;
  const description = `${card.accuracy.toFixed(1)}% accuracy · ${card.label} on ${APP_NAME}`;
  return {
    title,
    description,
    openGraph: { title, description, images: [SHARE_IMAGE] },
    robots: { index: false },
  };
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-fg-muted">{label}</p>
      <p className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

/** A public result card. Shows only what the owner chose to share; nothing private. */
export default async function SharedResultPage({ params }: PageProps<"/r/[attemptId]">) {
  const card = await loadCard((await params).attemptId);
  if (!card) notFound();

  const date = new Date(card.completedAt).toLocaleDateString("en", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-16">
      <article className="w-full max-w-lg rounded-2xl border border-border bg-surface p-8 shadow-[0_20px_60px_-30px_rgb(0_0_0/0.35)]">
        <header className="flex items-center gap-3">
          <Avatar name={card.typist.displayName} url={card.typist.avatarUrl} />
          <div>
            <p className="font-semibold">{card.typist.displayName}</p>
            <p className="text-sm text-fg-muted">@{card.typist.username}</p>
          </div>
        </header>
        <p className="mt-8 text-sm text-fg-muted">{card.label}</p>
        <p className="mt-1 text-8xl leading-none font-bold tracking-tight text-accent tabular-nums">
          {Math.round(card.wpm)}
          <span className="ms-2 text-xl font-medium text-fg-muted">wpm</span>
        </p>
        <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-4">
          <Figure label="Accuracy" value={`${card.accuracy.toFixed(1)}%`} />
          <Figure label="Raw" value={String(Math.round(card.rawWpm))} />
          <Figure label="Consistency" value={`${String(Math.round(card.consistency))}%`} />
          <Figure label="Time" value={`${(card.durationMs / 1000).toFixed(0)}s`} />
        </div>
        <footer className="mt-8 flex items-center justify-between border-t border-border pt-5 text-sm text-fg-muted">
          <span>{date}</span>
          <Logo />
        </footer>
      </article>
      <ButtonLink href="/typing-test">Take a typing test</ButtonLink>
    </main>
  );
}

import { APP_NAME } from "@typinglab/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "next/link";

import { BrandLockup } from "@/components/logo";
import { initials } from "@/components/ui/avatar";
import { shortTime } from "@/lib/clock";
import { absoluteUrl } from "@/lib/site";

import { loadCard } from "./load-card";

export async function generateMetadata({ params }: PageProps<"/r/[attemptId]">): Promise<Metadata> {
  const card = await loadCard((await params).attemptId);
  if (!card) return { title: "Result not found" };
  const title = `${String(Math.round(card.wpm))} wpm · ${card.typist.displayName}`;
  const description = `${card.accuracy.toFixed(1)}% accuracy · ${card.label} on ${APP_NAME}`;
  return {
    title,
    description,
    // The preview image is opengraph-image.tsx beside this file.
    openGraph: {
      type: "website",
      siteName: APP_NAME,
      url: absoluteUrl(`/r/${card.attemptId}`),
      title,
      description,
    },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: false },
  };
}

const ICON = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  viewBox: "0 0 24 24",
  "aria-hidden": true,
} as const;

const ICONS = {
  accuracy: (
    <svg {...ICON}>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  ),
  raw: (
    <svg {...ICON} fill="currentColor" stroke="none">
      <rect x="4" y="11" width="3.2" height="9" rx="1" />
      <rect x="10.4" y="4" width="3.2" height="16" rx="1" />
      <rect x="16.8" y="8" width="3.2" height="12" rx="1" />
    </svg>
  ),
  consistency: (
    <svg {...ICON}>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6Z" />
      <path d="m8.8 12 2.2 2.2 4.4-4.6" />
    </svg>
  ),
  time: (
    <svg {...ICON}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  ),
  date: (
    <svg {...ICON}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.2h.01M12 17.2h.01" strokeWidth="2.4" />
    </svg>
  ),
  bolt: (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M13.5 2 4.8 13.4h6.1L9.6 22l9.6-12.6h-6.3Z" />
    </svg>
  ),
};

function Stat({ icon, label, value }: { icon: keyof typeof ICONS; label: string; value: string }) {
  return (
    <div className="rc-stat">
      <p className="rc-stat-label">
        {ICONS[icon]}
        {label}
      </p>
      <p className="rc-stat-value">{value}</p>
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
    <main className="rc-page">
      <article className="rc-card">
        {/* The bolt watermark, in the theme's accent. */}
        <svg className="rc-bolt" viewBox="0 0 120 170" aria-hidden="true">
          <defs>
            <linearGradient id="rc-bolt-fill" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity="0.95" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0.05" />
            </linearGradient>
          </defs>
          <path d="M104 2 38 98h34L22 168l92-104H78L104 2Z" fill="url(#rc-bolt-fill)" />
        </svg>

        <header className="rc-who">
          <span className="rc-avatar" aria-hidden="true">
            {card.typist.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- a small, already-sized user upload.
              <img src={card.typist.avatarUrl} alt="" width={96} height={96} />
            ) : (
              initials(card.typist.displayName)
            )}
          </span>
          <span className="rc-divider" />
          <div className="min-w-0">
            <p className="rc-name truncate">{card.typist.displayName}</p>
            <p className="rc-handle truncate">@{card.typist.username}</p>
          </div>
        </header>

        <p className="rc-label">
          {card.label.split(" · ").map((part) => (
            <span key={part}>{part}</span>
          ))}
        </p>
        <p className="rc-score">
          <span className="rc-wpm">{Math.round(card.wpm)}</span>
          <span className="rc-unit">wpm</span>
        </p>
        <div className="rc-rule" aria-hidden="true" />

        <div className="rc-stats">
          <Stat icon="accuracy" label="Accuracy" value={`${card.accuracy.toFixed(1)}%`} />
          <Stat icon="raw" label="Raw" value={String(Math.round(card.rawWpm))} />
          <Stat
            icon="consistency"
            label="Consistency"
            value={`${String(Math.round(card.consistency))}%`}
          />
          <Stat icon="time" label="Time" value={shortTime(card.durationMs / 1000)} />
        </div>

        <footer className="rc-foot">
          <span className="rc-date">
            {ICONS.date}
            {date}
          </span>
          <span className="rc-logo">
            <BrandLockup />
          </span>
        </footer>
      </article>
      <Link href="/" className="rc-cta">
        {ICONS.bolt}
        Take a typing test
      </Link>
    </main>
  );
}

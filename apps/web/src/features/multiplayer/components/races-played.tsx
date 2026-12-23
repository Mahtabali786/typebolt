"use client";

import { LANGUAGES, type LanguageCode } from "@typinglab/shared";
import { useState } from "react";

import { Spinner } from "@/components/ui/spinner";

import { useRacesPlayed } from "../api";

const number = new Intl.NumberFormat("en");
/** Languages listed before "Show all". */
const TOP_LANGUAGES = 10;

const languageName = (code: string) =>
  code in LANGUAGES ? LANGUAGES[code as LanguageCode].name : code.toUpperCase();

function share(part: number, whole: number): string {
  if (whole === 0 || part === 0) return "–";
  const percent = (part / whole) * 100;
  return percent < 1 ? "<1%" : `${String(Math.round(percent))}%`;
}

/** Finished races per language: today so far, yesterday, the last 7 and 30 days. */
export function RacesPlayed() {
  const played = useRacesPlayed();
  const [all, setAll] = useState(false);
  const cell = "px-2 py-2 text-end tabular-nums";
  return (
    <section aria-labelledby="races-played" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="races-played" className="font-semibold">
          Races played
        </h2>
        <span className="text-xs text-fg-muted">Finished races · today counts so far</span>
      </div>
      {played.isPending ? (
        // The table's head, its total and one language.
        <div className="min-h-[7rem]">
          <Spinner />
        </div>
      ) : played.error ? (
        <p className="text-sm text-fg-muted">The race counts aren&apos;t available right now.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="text-[11px] tracking-wide text-fg-muted uppercase">
              <tr className="border-b border-border">
                <th className="px-2 py-2 text-start font-medium">Language</th>
                <th className="px-2 py-2 text-end font-medium">Today</th>
                <th className="px-2 py-2 text-end font-medium">Yesterday</th>
                <th className="px-2 py-2 text-end font-medium">Last 7 days</th>
                <th className="px-2 py-2 text-end font-medium">Last 30 days</th>
                <th className="px-2 py-2 text-end font-medium">Share · 30 days</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr className="bg-accent-soft/60 font-semibold">
                <td className="px-2 py-2">All languages</td>
                <td className={cell}>{number.format(played.data.total.today)}</td>
                <td className={cell}>{number.format(played.data.total.yesterday)}</td>
                <td className={cell}>{number.format(played.data.total.last7Days)}</td>
                <td className={cell}>{number.format(played.data.total.last30Days)}</td>
                <td className={cell} />
              </tr>
              {(all ? played.data.languages : played.data.languages.slice(0, TOP_LANGUAGES)).map(
                (row) => {
                  const ratio =
                    played.data.total.last30Days > 0
                      ? row.last30Days / played.data.total.last30Days
                      : 0;
                  return (
                    <tr key={row.language}>
                      <td className="px-2 py-2">{languageName(row.language)}</td>
                      <td className={cell}>{number.format(row.today)}</td>
                      <td className={cell}>{number.format(row.yesterday)}</td>
                      <td className={cell}>{number.format(row.last7Days)}</td>
                      <td className={cell}>{number.format(row.last30Days)}</td>
                      <td className={cell}>
                        <span className="inline-flex items-center justify-end gap-2">
                          <span
                            aria-hidden="true"
                            className="h-1 rounded-full bg-accent"
                            style={{ width: `${String(Math.max(2, ratio * 64))}px` }}
                          />
                          <span className="w-9 text-xs text-fg-muted">
                            {share(row.last30Days, played.data.total.last30Days)}
                          </span>
                        </span>
                      </td>
                    </tr>
                  );
                },
              )}
              {played.data.languages.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-2 py-3 text-fg-muted">
                    No races finished in the last 30 days yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {played.data.languages.length > TOP_LANGUAGES && (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => {
                setAll((current) => !current);
              }}
              className="mt-2 text-xs text-accent hover:underline"
            >
              {all
                ? "Show the top languages only"
                : `Show all ${String(played.data.languages.length)} languages`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

"use client";

import { cx } from "@/lib/cx";
import { useServerClock } from "@/features/multiplayer/hooks/use-server-clock";

import { useHealthQuery } from "../api";

type Tone = "ok" | "warn" | "down" | "pending";

const DOT: Record<Tone, string> = {
  ok: "bg-success",
  warn: "bg-warning",
  down: "bg-error",
  pending: "bg-fg-subtle animate-pulse",
};

function Row({ label, tone, value }: { label: string; tone: Tone; value: string }) {
  return (
    <li className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <span className="text-fg-muted">{label}</span>
      <span className="inline-flex items-center gap-2 font-medium tabular-nums">
        <span aria-hidden="true" className={cx("size-1.5 rounded-full", DOT[tone])} />
        {value}
      </span>
    </li>
  );
}

/** Live view of the web ↔ API ↔ database ↔ realtime wiring. */
export function SystemStatus() {
  const health = useHealthQuery();
  const realtime = useServerClock();

  const api: [Tone, string] = health.isPending
    ? ["pending", "Checking"]
    : health.isError
      ? ["down", "Unreachable"]
      : [health.data.status === "ok" ? "ok" : "warn", `v${health.data.version}`];

  const database: [Tone, string] = health.data
    ? health.data.services.database === "up"
      ? ["ok", "Connected"]
      : ["down", "Unavailable"]
    : ["pending", "—"];

  const socket: [Tone, string] =
    realtime.status === "connected"
      ? ["ok", "Connected"]
      : realtime.status === "connecting"
        ? ["pending", "Connecting"]
        : ["down", "Disconnected"];

  const clock: [Tone, string] = realtime.clock
    ? [
        "ok",
        `${realtime.clock.offsetMs >= 0 ? "+" : ""}${Math.round(realtime.clock.offsetMs)} ms · rtt ${Math.round(realtime.clock.rttMs)} ms`,
      ]
    : ["pending", "—"];

  return (
    <section className="rounded-(--radius-card) border border-border bg-surface p-5">
      <h2 className="text-sm font-semibold">System status</h2>
      <ul className="mt-2 divide-y divide-border">
        <Row label="REST API" tone={api[0]} value={api[1]} />
        <Row label="Database" tone={database[0]} value={database[1]} />
        <Row label="Realtime" tone={socket[0]} value={socket[1]} />
        <Row label="Clock offset" tone={clock[0]} value={clock[1]} />
      </ul>
    </section>
  );
}

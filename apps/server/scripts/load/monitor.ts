import { spawn, type ChildProcess } from "node:child_process";

import type pg from "pg";

/**
 * Resource measurements for the load harness: the server process's CPU and memory, the
 * database's write counters and Redis's command and memory counters. Each is read before
 * and after a scenario; the report shows the difference.
 */

export interface ProcessSample {
  at: number;
  /** Total CPU seconds used by the process so far. */
  cpuSeconds: number;
  workingSetMb: number;
  privateMb: number;
}

/**
 * Samples a process once a second through one long-running PowerShell loop (Windows) or
 * `ps` (elsewhere), so sampling itself costs almost nothing.
 */
export class ProcessSampler {
  readonly samples: ProcessSample[] = [];
  private child: ChildProcess | null = null;

  start(pid: number): void {
    const windows = process.platform === "win32";
    const command = windows
      ? `while ($true) { $p = Get-Process -Id ${String(pid)} -ErrorAction SilentlyContinue; if ($p) { "$($p.CPU) $($p.WorkingSet64) $($p.PrivateMemorySize64)" }; Start-Sleep -Milliseconds 1000 }`
      : `while true; do ps -o times=,rss=,vsz= -p ${String(pid)}; sleep 1; done`;
    this.child = windows
      ? spawn("powershell", ["-NoProfile", "-Command", command])
      : spawn("sh", ["-c", command]);
    this.child.stdout?.on("data", (chunk: Buffer) => {
      for (const line of chunk.toString().trim().split(/\r?\n/)) {
        const [cpu, ws, priv] = line.trim().split(/\s+/).map(Number);
        if (cpu === undefined || ws === undefined || Number.isNaN(cpu)) continue;
        this.samples.push({
          at: Date.now(),
          cpuSeconds: cpu,
          // `ps` reports kilobytes; Get-Process reports bytes.
          workingSetMb: windows ? ws / 2 ** 20 : ws / 1024,
          privateMb: windows ? (priv ?? 0) / 2 ** 20 : (priv ?? 0) / 1024,
        });
      }
    });
  }

  stop(): void {
    this.child?.kill();
    this.child = null;
  }

  /** CPU use (% of one core) and peak memory between two times. */
  window(from: number, to: number) {
    let inside = this.samples.filter((sample) => sample.at >= from && sample.at <= to);
    // After a restart the CPU counter starts again: measure the newest process only.
    const restarted = inside.findLastIndex(
      (sample, index) => index > 0 && sample.cpuSeconds < (inside[index - 1]?.cpuSeconds ?? 0),
    );
    if (restarted > 0) inside = inside.slice(restarted);
    const first = inside[0];
    const last = inside.at(-1);
    if (!first || !last || last.at === first.at) return null;
    return {
      cpuPercent: (100 * (last.cpuSeconds - first.cpuSeconds)) / ((last.at - first.at) / 1000),
      peakCpuPercent: Math.max(
        ...inside.slice(1).map((sample, index) => {
          const before = inside[index];
          if (!before) return 0;
          return (100 * (sample.cpuSeconds - before.cpuSeconds)) / ((sample.at - before.at) / 1000);
        }),
      ),
      peakWorkingSetMb: Math.max(...inside.map((sample) => sample.workingSetMb)),
      endWorkingSetMb: last.workingSetMb,
    };
  }

  latest(): ProcessSample | undefined {
    return this.samples.at(-1);
  }
}

export interface DbCounters {
  commits: number;
  inserted: number;
  updated: number;
  deleted: number;
}

export async function dbCounters(client: pg.Client): Promise<DbCounters> {
  // Statistics are flushed lazily; ask for fresh numbers.
  await client.query("SELECT pg_stat_clear_snapshot()");
  const { rows } = await client.query<{
    xact_commit: string;
    tup_inserted: string;
    tup_updated: string;
    tup_deleted: string;
  }>(
    `SELECT xact_commit, tup_inserted, tup_updated, tup_deleted
       FROM pg_stat_database WHERE datname = current_database()`,
  );
  const row = rows[0];
  return {
    commits: Number(row?.xact_commit ?? 0),
    inserted: Number(row?.tup_inserted ?? 0),
    updated: Number(row?.tup_updated ?? 0),
    deleted: Number(row?.tup_deleted ?? 0),
  };
}

export function dbDelta(before: DbCounters, after: DbCounters): DbCounters {
  return {
    commits: after.commits - before.commits,
    inserted: after.inserted - before.inserted,
    updated: after.updated - before.updated,
    deleted: after.deleted - before.deleted,
  };
}

/** The two Redis calls the monitor needs (any node-redis client has them). */
export interface RedisClient {
  info(section: string): Promise<string>;
  scanIterator(options: { MATCH: string; COUNT: number }): AsyncIterable<string[]>;
}

export interface RedisCounters {
  commands: number;
  usedMemoryMb: number;
  rateLimitKeys: number;
}

export async function redisCounters(redis: RedisClient): Promise<RedisCounters> {
  const stats = await redis.info("stats");
  const memory = await redis.info("memory");
  const field = (text: string, name: string) =>
    Number(new RegExp(`^${name}:(\\d+)`, "m").exec(text)?.[1] ?? 0);
  let keys = 0;
  for await (const batch of redis.scanIterator({ MATCH: "tl:rl:*", COUNT: 1000 })) {
    keys += batch.length;
  }
  return {
    commands: field(stats, "total_commands_processed"),
    usedMemoryMb: field(memory, "used_memory") / 2 ** 20,
    rateLimitKeys: keys,
  };
}

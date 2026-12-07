# Multiplayer load and reliability testing (December 2026)

What the race server was measured to do under concurrent players and injected faults, what
broke, what was fixed, and what to change before going further. Every number below was
measured; nothing here is a capacity claim beyond what was run.

## 1. Method

`npm run load:race -w @typinglab/server` (harness in `apps/server/scripts/load/`) starts its
own API process and drives it the way browsers do:

- **Real accounts and sessions.** Each simulated player registers an `ld_…@example.test`
  account, keeps cookies and the CSRF token, and opens an authenticated Socket.IO connection
  (WebSocket transport). Everything it creates is deleted at the end.
- **Real races.** Players create, join, ready and start rooms. They type the passage the
  server assigned, built with the same `TypingEngine` as the web app, at a personal pace of
  80–139 ms per key. They stream progress batches every 250 ms, as the client does, and
  submit the keystroke log over HTTP for server scoring.
- **Faults.** Network interruptions (the transport is killed, then reconnects and rejoins),
  delayed, out-of-order and repeated batches, concurrent duplicate submissions, quitting
  mid-race, matchmaking cancellations, and `SIGKILL` of the server mid-race followed by a
  restart.
- **Checks after every race.** These compare the database against what players saw:
  - the competition is `COMPLETED`;
  - every racer has exactly one result;
  - places are tie-aware and match the live ranking;
  - every attempt is `COMPLETED` and verified;
  - the place each player saw equals the stored place.
- **Measurements:**
  - progress-ack round trip;
  - standings broadcast lag (server timestamp to receipt);
  - submission latency;
  - the server's CPU and working set, sampled each second;
  - PostgreSQL row and commit counters (`pg_stat_database`);
  - Redis command count, memory and keys;
  - live rooms left at the end.

**Environment and its limits:**

| | |
| --- | --- |
| Machine | One laptop: Intel i5-1145G7 (4 cores / 8 threads), 16 GB, Windows 11, Node 24 |
| Topology | The load generator, API, PostgreSQL and Redis all on the same machine. The harness competes with the server for CPU, and there is no network latency |
| Server | Run through `tsx` (TypeScript compiled on the fly), not the production build, which adds CPU and memory |
| Mode | `NODE_ENV=test` with the per-IP HTTP limit raised: every simulated player shares one IP. Logging is off in test mode. Per-socket event limits are unchanged |
| Players | Bots type without mistakes at a steady pace. Races start together and end within a few seconds of each other, so submissions arrive in bursts. That is harsher than real traffic, where races are staggered |

## 2. Results

Final run (all scenarios in sequence, one server process; later scenarios reuse earlier
accounts). Latency in ms; CPU is the average share of one core over the scenario (peak in
brackets); RAM is the peak working set.

| Scenario | Progress ack p50 / p95 / max | Standings lag p95 | Submit p95 / max | CPU avg (peak) | RAM | DB rows inserted / updated, commits | Redis commands | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2 players, 1 room | 2 / 6 / 6 | 1 | 160 / 160 | 3% (14%) | 283 MB | 19 / 49, 56 | 9 | consistent |
| 10 players, 1 room | 3 / 5 / 7 | 2 | 107 / 107 | 6% (29%) | 272 MB | 306 / 43, 153 | 33 | consistent |
| 50 players, 5 rooms | 5 / 12 / 16 | 1 | 121 / 155 | 14% (52%) | 326 MB | 2,738 / 481, 952 | 153 | consistent |
| 100 players, 10 rooms | 4 / 12 / 16 | 2 | 133 / 148 | 23% (62%) | 408 MB | 3,942 / 1,713, 1,768 | 303 | consistent |
| 200 players, 20 rooms | 7 / 16 / 31 | 2 | 296 / 764 | 45% (124%) | 440 MB | 8,106 / 4,078, 3,503 | 603 | consistent |

Across all runs of the 200-player scenario, progress-ack p95 stayed between 12 and 21 ms.
Submit p95 varied between 0.3 s and 1.4 s (max 2.1 s): that is the one figure that degrades
with load (§3).

| Fault scenario | What happened | Result |
| --- | --- | --- |
| Join and leave churn: 18 players hop between two rooms 10 times each, concurrently | Both rooms end with only their hosts; no stale seats | consistent |
| Disconnect for 2 s during the countdown (2 of 4 players) | Seats kept; both raced, results stored | consistent |
| Disconnect for 3 s mid-race (2 of 4 players) | Reconnected, rejoined and resumed streaming; all 4 finished and were ranked | consistent |
| Delayed, out-of-order and repeated progress batches | A batch ahead of the stream is answered "resume from N"; identical late resends are accepted; no false rejections | consistent |
| 4 identical submissions per player, at once | One scored (200), the others 409; one result per player | consistent |
| A player quits at half the text and leaves | Race finishes for the others; the quitter is unplaced, not ranked | consistent |
| Matchmaking: 8 search, 3 cancel straight away | Every search ends exactly once (matched or cancelled). A player matched before their cancel arrived is matched only, not both | consistent (after fix, §4) |
| Server killed (`SIGKILL`) mid-race in 3 rooms, restarted | All 12 streams failed (expected). On start-up the 3 races were closed as `CANCELLED` with 0 results. Old room codes answer `NOT_FOUND`; late submissions of the dead races are refused (422); sockets reconnect | consistent |

Across scenarios:

- **Connection stability.** No unexpected disconnects in any scenario except the deliberate
  kill. There were no rejected progress batches and no failed submissions.
- **Room cleanup.** After every scenario, 0 rooms were still open (admin live-rooms
  endpoint). Closed rooms stay readable for 5 minutes by design and are then dropped.
  Memory went back to about 300 MB after the 200-player peak.
- **Redis.** It is used only for HTTP rate limits: one command per HTTP request (about 3 per
  player per race), memory steady at 0.8 MB, at most a few keys. Socket traffic doesn't touch
  Redis.
- **Database.** A finished race costs about 40 inserted and 20 updated rows, in about 17
  commits, per player. That covers the attempt, the scored result and its statistics,
  participant and result rows, rating and achievement bookkeeping. Live progress is never
  written: it stays in memory. 200 players finishing within a few seconds meant about 3,500
  commits in 15 s.

## 3. Bottlenecks

1. **The result-submission burst is the first thing to degrade.** Progress handling is
   cheap: ack p95 grew only from 6 to 16 ms between 2 and 200 players. Submission p95 stayed
   at 100–160 ms up to 100 players, then reached 0.3–1.4 s at 200. When a race ends, every
   player submits at once. Each submission is replayed and scored on the main thread, then
   written in several transactions. Rating and achievement bookkeeping for each finished
   race runs alongside, through one pool of 10 PostgreSQL connections. CPU peaked above one
   core (124%) at the same moment. With the load generator on the same machine, these runs
   can't separate CPU from pool waiting.
2. **One process holds all live state.** Rooms, live trackers and the queue are in memory
   (`docs/MULTIPLAYER.md` §9). That is fast (no network hop per batch) but caps the system at
   one Node event loop. A restart cancels every live race, which was verified: they are
   closed cleanly and never half-scored.
3. **The start-up clean-up assumes exactly one API process.** This was demonstrated by
   accident. During testing, a dev server on the same database restarted (its file watcher)
   and its start-up `cancelOrphaned` cancelled the load server's live races mid-run. The
   symptoms were rooms closing under the racers and finished races stored as `CANCELLED`
   with no results. This is the limit documented in `DEPLOYMENT.md` §7. It means a rolling
   or blue-green deploy, where old and new processes overlap, would cancel the old process's
   live races. The production compose file runs one replica and replaces it (stop, then
   start), so it is not affected. The harness now refuses to run while another API answers
   on the configured port.

## 4. Issues found and fixed

| Issue | Fix |
| --- | --- |
| **Matchmaking matched players who had just cancelled** (seen in 1 full run of 3). A matching pass read the queue, then awaited the blocked-pairs query, and awaited each race's creation before starting the next group. A cancel during those awaits removed the search and recorded `CANCELLED`, but the pass still placed the player in a race, with a second record, `MATCHED` | `MatchmakingService.tick` reads the queue after the await and re-checks every group before starting it. A group with a player who has left is skipped, and its other players stay queued. Two unit tests reproduce both interleavings (`race.matchmaking.test.ts`); they fail on the old code |
| The harness itself: hangs on a dead server, pacing faster than the per-socket event limit, waiting for a quitter's result | Progress acks time out after 5 s, churn hops at the limit's pace (about 1 per second), and the harness waits only for players who stay. These were test bugs, not server bugs |

The other server findings of the review (countdown/departure interleavings, submission
retries, the result path no longer waiting for race bookkeeping) are in
[AUDIT.md](AUDIT.md). They were fixed before this run, and the run exercised them.

## 5. Scaling recommendations

In order: cheapest and most useful first.

1. **Measure from a second machine against the production build** before any capacity
   statement. Raise players in steps (200, 400, 800) with staggered race starts, as real
   traffic is. Watch submit p95 and progress-ack p95: they are the two numbers that
   matter to players. This run demonstrates 200 concurrent racers on one laptop shared with
   the load generator. It says nothing about more.
2. **Size the database pool explicitly.** It is pg's default of 10 connections today. Pass
   `max` to `PrismaPg` from an environment variable, and use a pool size the database
   server allows. Add PgBouncer if several processes ever share the database. This is the
   cheapest relief for the submission burst.
3. **Instrument the burst.** Expose event-loop delay (`perf_hooks.monitorEventLoopDelay`),
   pool waiting count and submission latency in `/health`, or in logs every minute. The
   next bottleneck can then be identified in production rather than guessed.
4. **If submit latency is the limit: queue the post-race bookkeeping.** Ratings and
   achievements already run after the response. A small serial queue per process, or a
   Redis-backed job, would stop them competing with the next race's submissions. Only do
   this if (3) shows pool contention.
5. **Before a second API instance or a rolling deploy:** follow `MULTIPLAYER.md` §9. That
   means the Socket.IO Redis adapter, sticky sessions, rooms owned per instance, and the
   queue in Redis. Make the start-up clean-up per instance: record the owning instance on
   each live competition, and cancel only rooms whose owner's heartbeat has expired. Until
   then keep `replicas: 1` and the stop-then-start deploy, and announce deploys
   (`DEPLOYMENT.md` §5).

Not recommended now:
- moving live progress to Redis (it costs a network hop per batch for no measured gain);
- changing the progress protocol (its cost stayed flat);
- sharding rooms across processes while one process is far from saturated on progress
  traffic.

## 6. Reproducing

```bash
# Stop the dev API first: its start-up clean-up would cancel the harness's races.
npm run load:race -w @typinglab/server                  # every scenario (about 4 minutes)
npm run load:race -w @typinglab/server -- 200 restart   # scenarios whose name matches
```

It needs PostgreSQL (`apps/server/.env`) and Redis (`LOAD_REDIS_URL`, default
`redis://localhost:6379`). Per-scenario figures are written to
`apps/server/load-results.json` (git-ignored).

# Code audit (final review, December 2026)

A senior-engineer review of the whole repository against eighteen concerns: architecture,
duplication, Prisma relations and indexes, queries, types, error handling, authentication,
Socket.IO synchronisation, races, duplicate results, leaks, re-renders, loading and error
states, accessibility, SEO, performance and tests. Findings were checked against the code
(and, for accessibility, measured with axe-core) before being listed. Each has a status;
the multiplayer load results are in [LOAD_TESTING.md](LOAD_TESTING.md).

Priority: **P1** can lose or corrupt data or break a core flow; **P2** visible defect or
real risk under plausible conditions; **P3** quality, consistency or minor risk.

## Findings

| # | P | Area | Finding | Status |
| --- | --- | --- | --- | --- |
| 1 | P1 | Race conditions | `startCountdown` captured the player list, then awaited text selection and test issuing. A player who left during those awaits still received an assignment and a participant row; a countdown that fell back to the lobby and restarted meanwhile could be overwritten by the stale continuation. | Fixed (group 1) |
| 2 | P1 | Error handling | The last racer's result submission (HTTP) awaited the whole race finish: storing standings, ratings and achievements. A failure there returned 500 ("couldn't be scored") for a result that was already saved, and every race's last submission waited for rating work. | Fixed (group 1) |
| 3 | P1 | Reconnection | A result submission that failed on a brief network drop was never retried, so a racer who lost the connection as they finished lost their scored run. Submissions are idempotent on the server, so retrying is safe. | Fixed (group 1) |
| 4 | P2 | Accessibility | Key labels on the on-screen keyboard (Grid Board) fail WCAG AA contrast in both themes (about 2.2:1). | Fixed (group 2) |
| 5 | P2 | Accessibility | The scrollable code view in code tests can't be reached by keyboard (axe `scrollable-region-focusable`). | Fixed (group 2) |
| 6 | P2 | SEO | Course and exam pages are in the sitemap but all share the titles "Course" and "Exam", with no description or canonical URL. | Fixed (group 2) |
| 7 | P3 | Authentication | Two simultaneous refreshes of the same unrotated refresh token can both succeed. On review this is the same behaviour as the deliberate rotation grace window (a second tab refreshing at once mustn't sign the user out), and reuse after the window still revokes the whole family, so a conditional claim would change nothing. | Reviewed, accepted |
| 8 | P2 | Race finish | If storing a finished race failed, the room stayed `FINISHED` in memory while the database record stayed `IN_PROGRESS` until the next restart cancelled it. | Fixed (group 1, with #2: the failure is logged and the record closed as cancelled) |
| 9 | P3 | Architecture | The README says repositories are the only place a module calls Prisma; admin, ratings, achievements, content and parts of auth query directly. The code is clear and transactional, so the documentation is corrected rather than the code moved. | Fixed (docs) |
| 10 | P3 | Types | `race.history.ts` casts a JSON column (`settings`) instead of parsing it. | Fixed (group 2) |
| 11 | P3 | Tests | No unit test covered countdown/departure interleavings, and no browser test covered accessibility. | Fixed (tests added with #1, axe suite added) |
| 12 | P3 | Performance | Live race standings re-render the whole race page twice a second; the typing surface itself only re-renders on keystrokes. Measured cost is small (one room's players); left as is. | Accepted |
| 13 | P1 | Race conditions | Found by the load test (one run in three): a matchmaking pass read the queue, then awaited the blocked-pairs query before forming groups (and awaited each race's creation before starting the next group). A player who cancelled during those awaits was still matched, and got both a `CANCELLED` and a `MATCHED` record. Each pass now reads the queue after the await and skips a group whose player has left it. | Fixed (load testing; unit tests reproduce both interleavings) |

## Checked and found sound

- **Duplicate competition results.** Submissions claim the attempt atomically (`status =
  IN_PROGRESS` → completed, once; a repeat gets 409); the race takes one result per
  player; finishing a race claims the competition (`IN_PROGRESS` → `COMPLETED`) in the same
  transaction that writes standings; ratings use a `rated_at` claim. Demonstrated under
  load in LOAD_TESTING.md.
- **Socket.IO synchronisation.** Clients only send intentions; the server owns every
  transition, checks the state machine on each, validates every payload with Zod, rate
  limits each event per socket, keys the client session by attempt id (re-sent assignments
  after a reconnect don't reset typing), and uses an epoch-based server clock for countdowns.
- **Memory.** Closed rooms are removed after their retention, taking their seats and
  attempt index with them; room timers are cleared on every final state; socket timers
  are cleared on disconnect; matchmaking stops its timer on shutdown. Measured under load.
- **Indexes and relations.** Every hot query (history, leaderboards by context and
  completion time, report queue, audit log, sessions, tokens) has a matching index;
  cascades are explicit and checked by `npm run db:verify`.
- **Types.** No `any` in source; two documented `as unknown as` casts; strict compiler
  options including `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`.
- **Authentication.** HTTP-only cookies, refresh rotation with family revocation on reuse,
  CSRF tokens, per-IP and per-account limits, role re-read from the database for staff.

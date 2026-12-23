# Multiplayer races

Real-time typing races at `/race`: quick match against players of similar speed, public rooms, and private rooms with invitation links. Phase 10 built the foundation (authenticated Socket.IO, rooms, the state machine). Phase 11 adds matchmaking, server-validated live progress and standings, race history, and the reliability guarantees described below.

Socket.IO runs on the existing Express HTTP server (one process, one port, one deploy). The server owns every decision that matters: who is matched, when a race starts, the text, the live standings, when it ends, the scores, the ranking and what is stored. Clients send intentions (search, join, ready, start) and keystrokes, and display what the server tells them.

```
browser ──WSS (Socket.IO)──► sockets/  auth handshake · event validation · rate limits
   │                             │
   │                             ├─► MatchmakingService ──► formGroups (race.queue.ts: skill ranges)
   │                             ▼
   │                      RaceService ──► RaceRoom (state machine, players, host, readiness)
   │                             │    ├─► LiveTracker per player (replays streamed keystrokes)
   │                             │    └─► RoomRegistry (rooms by code / user / attempt, in memory)
   │                             ├─► tests.service.issueAttempt  (one issued test per player)
   │                             └─► race.repository  (Competition rows, results, matchmaking log)
   │
   └──HTTPS POST /tests/:id/submit ──► replayed, re-scored, integrity-checked
                                       + checked against the live stream ──► RaceService.recordResult
```

## 1. Competition states

`packages/shared/src/race/state.ts` defines the state machine. `transition(from, to)` throws `InvalidTransitionError`, and `RaceRoom.moveTo` turns that into an `INVALID_STATE` error for the client. No other code assigns a state.

| From | Allowed to | When |
|---|---|---|
| `WAITING` | `READY`, `COUNTDOWN`, `CANCELLED` | At least two players, all of them ready / the host started, or a public room's start timer ran out, with at least two players (ready or not) / everyone left, or the lobby sat idle |
| `READY` | `WAITING`, `COUNTDOWN`, `CANCELLED` | Someone became unready, joined or left / the host started (private), automatically (public), or at once (matched) |
| `COUNTDOWN` | `IN_PROGRESS`, `WAITING`, `CANCELLED` | `startsAt` was reached / players left and fewer than two remain (matched races are cancelled instead: they have no lobby) |
| `IN_PROGRESS` | `FINISHED`, `CANCELLED` | Everyone still racing has submitted, or `endsAt` + the grace period passed / everyone left |
| `FINISHED`, `CANCELLED` | none | Final |

The room code is released when a race reaches a final state. The finished room stays in memory for 5 minutes, so late reconnects still see the results.

## 2. Ways to race

| | |
|---|---|
| **Quick match** | `queue:join` searches for opponents of similar speed (§3). When a match is found the server creates a closed `MATCH` room with everyone seated and ready, starts the countdown at once and sends `queue:matched { code }` |
| **Public rooms (Quick Join)** | `room:quick` joins the oldest open public room in the language with a free seat, or opens a new one (20 seats, 75 common words, 3 minutes). Nobody is in charge: the countdown starts the moment the second player arrives. Later arrivals still join during the countdown, until `lateJoinCutoffMs` (1.5 s) before the start; if the room drops below two players during the countdown it goes back to waiting. `room:create { visibility: "PUBLIC" }` opens a listed room with chosen settings that behaves the same way. `GET /races/public` lists open public rooms with `startsInMs` (time to the start while counting down) |
| **Private rooms** | `room:create` makes a room that only its code reaches. The host chooses the text (common words or a prose passage), word count, time limit and player limit. Like public rooms, the race starts by itself: the countdown begins as soon as a second player joins, and others can join during it until just before the start. There is no start button |
| **Ghost race** | `room:ghost` opens a closed room and starts at once. Without a username: your best race and the week's fastest, with bots when there are fewer than two ghosts. With `username`: that player's best run and yours, no bots. Their best verified race is used, or their best standard test (30 s or 25 words and up) when they have no race. A player hidden by their profile setting or by a block is "not found". `GET /races/ghosts?language=` lists friends first, then the fastest public players who appear on leaderboards. |
| **Rematch** | `room:rematch` after a race. The site offers it for ghost races only ("Race the ghost again"); other races end with Quick Join. In the API: A private room reopens once with the same settings and size; the finished room's state carries the new code (`nextCode`), so everyone from the race can follow into the same room. A public race joins the next public room (Quick Join). Matched races can't be repeated (`FORBIDDEN`): search again |
| **Room codes and invitation links** | Six characters from an alphabet without look-alikes (no `0/O`, `1/I/L`), generated with `crypto.randomInt`. The invitation link is `/race/<code>`, and opening it joins the room |
| **Limits** | 2–20 players (matches: up to 4). Players can join during the countdown until `lateJoinCutoffMs` (1.5 s) before the start; after that, joining is refused with `INVALID_STATE`. A late joiner gets their issued test straight away, and nobody can join a matched race (`FORBIDDEN`) |
| **Host** | The creator. When the host leaves, the player who has been seated longest and is still connected takes over. When the last person leaves a public race that has started, its bots race on to the end for anyone watching: the ranking is shown, but nothing is stored (the record closes as cancelled) and the race leaves the lobby's lists |
| **Readiness** | Kept in the protocol (`room:ready`) but no longer gates the start: everyone in the room races. A player who joins during the countdown is marked ready |
| **One activity per player** | Joining or creating a room leaves the previous one and ends any quick-match search. A player in an unfinished race can't search |

A user may have several tabs open. All their sockets join a per-user channel (`user:<id>`) and follow the room channel (`race:<code>`).

## 3. Matchmaking

The queue (`race.matchmaking.ts`, with the rules in `race.queue.ts`) lives in memory and is matched on a one-second beat.

- **Skill.** A player's skill is their average net wpm over their last 20 verified tests (`recentSkill`). With fewer than 3 such tests there is no estimate, and the player can be matched with anyone. Seasonal Glicko ratings (`CompetitionRating`) are part of the schema for ranked play later. Quick match deliberately doesn't use them yet, because most players have no rated games.
- **Range.** Two players match when each accepts the other's skill. The accepted difference starts at ±10 wpm and grows by 1.5 wpm per second of waiting. After 30 s anyone in the same language will do. The search gives up after 2 minutes (`queue:ended { reason: "timeout" }`).
- **Groups.** The longest-waiting player is served first, together with the closest compatible others, up to 4 players. Everyone in a group must accept everyone else, not just the first player.
- **No duplicates.**
  - One queue entry per user: joining again while searching returns the current status.
  - Matched players are taken out of the queue before their race is created, and matching never runs twice at once (a re-entrancy guard). While a match is being created, those players can't queue again.
  - A user seated in an unfinished race can't queue. Entering any room ends the search, and each pass drops entries whose user has since joined a room.
  - If creating the race fails, the players go back into the queue with their wait time intact.
- **Cancellation and disconnects.** `queue:leave` ends a search. So does closing the user's last open socket, because a race needs someone at the keyboard. Every resolved search is stored in `matchmaking_records` as `MATCHED` (with the competition), `CANCELLED` or `TIMED_OUT`. That table feeds wait-time metrics and `GET /matchmaking/history`.

## 4. Live progress and standings

Players never tell the server their position or speed. Every 250 ms (4 Hz) the client sends the keystroke events typed since the last acknowledged batch: `race:progress { from, events }`, at most 200 events. The server replays them in the player's `LiveTracker` (`race.live.ts`) against the exact issued text, on its own copy of the typing engine. Live progress, wpm, accuracy and completion all come from that replay.

**Ordering and resends.** `from` is the index of the first event in the batch. The acknowledgement returns how many events the server now holds (`{ received }`).
- A batch that skips ahead (one was lost) gets the server's count back, and the client resends from there.
- A resend that overlaps events the server already holds must repeat them exactly.
- After a reconnect the client starts again from 0, and the overlap check makes that harmless.

**Rejections** (`INVALID_PROGRESS`, which lasts for the rest of the race):
- events whose timestamps go backwards;
- appended text, pause or resume events;
- an insert longer than 40 characters (a paste);
- an event the engine refuses (a sequence the client's own engine could never have recorded);
- typing more than 1.5 s before the server's start time;
- keystrokes that span more time than has passed since the start on the server's clock (+1.5 s tolerance);
- more characters than 25 a second (about 300 wpm) since the start.

A player whose progress was rejected is shown as "progress not verified", gets no live position, and their final result is not verified (§6).

**Broadcast frequency.** Opponents never receive keystrokes. Each room gets one `race:standings` message at most twice a second, and only when something changed. Each message lists every player's progress, wpm, accuracy, completion, live position and rejection flag. It is sent volatile, so under backpressure it is dropped in favour of the next one. A race of N players therefore costs about 4N small messages in and at most 2 room broadcasts out per second, however fast anyone types.

**Live position.** Players who completed the text rank first, ordered by when the server received the completing batch. Everyone else follows by progress, then speed. Nobody has a position until they have typed something. Live positions are for display only. The final ranking comes from scored submissions.

## 5. Events

The contract is typed in `packages/shared/src/contracts/socket.ts`, and the payload schemas are in `contracts/race.ts`. Every client event is validated with its Zod schema (strict objects, so unknown keys are rejected) before any handler runs.

| Client → server | Ack | |
|---|---|---|
| `time:ping { clientSentAt }` | `{ clientSentAt, serverTime }` | Clock sync. Visitors may use it |
| `queue:join { language }` | `QueueStatus` | Quick match. Idempotent while searching |
| `queue:leave {}` | `null` | |
| `room:create { visibility, maxPlayers, settings }` | `RoomState` | |
| `room:join { code }` | `RoomState` | Idempotent for a seated player (resubscribes after a reconnect) |
| `room:quick { language }` | `RoomState` | Public room |
| `room:ghost { language, username? }` | `RoomState` | Race past runs: your own and the week's fastest, or a player's |
| `room:leave {}` | `null` | |
| `room:ready { ready }` | `RoomState` | Lobby only |
| `room:rematch {}` | `RoomState` | After the race: the rematch room, or the next public room |
| `room:settings { settings, maxPlayers? }` | `RoomState` | Host only, lobby only. Only the fields sent change |
| `race:progress { from, events }` | `{ received }` | New keystrokes (§4) |

Acknowledgements are `{ ok: true, data }` or `{ ok: false, error: { code, message } }`. The codes are `UNAUTHORIZED`, `VALIDATION_FAILED`, `NOT_FOUND`, `ROOM_FULL`, `INVALID_STATE`, `FORBIDDEN`, `RATE_LIMITED`, `INVALID_PROGRESS` and `INTERNAL_ERROR`. A handler error never crashes the socket. Unexpected errors are logged and reported as `INTERNAL_ERROR`.

| Server → client | |
|---|---|
| `session:ready { socketId, serverTime, signedIn }` | Sent after every connection |
| `session:expired` | The access token behind the connection expired; the server then disconnects |
| `queue:status` | Every second while searching: when the search started, the skill estimate, the current range and how many are searching |
| `queue:matched { code }` / `queue:ended { reason }` | The search found a race / gave up or was stopped |
| `room:state` | The whole room after every change: players (host, ready, connected, live stats and position, result with `durationMs`, place, outcome), settings and the server timestamps. Once the race is `FINISHED`, each player also carries `trace` (characters typed by each second of the race, sampled by the server from the live replay), and, after the race is stored, `races` (their finished races in total) and `achievements` (the ones this race unlocked) |
| `race:assignment` | Private to one player: their issued test (`attemptId`, `seed`, `setup`) plus `startsAt` and `endsAt`. Sent again after a reconnect |
| `race:standings` | Live standings, at most 2 Hz (§4) |

**Rate limits.** Each socket and event has a token bucket: 2 requests a second with bursts of 5 for room and queue events, and 8 a second for progress (twice the client's rate, which leaves room for resends). Requests over the limit are refused with `RATE_LIMITED`. `maxHttpBufferSize` is 32 kB.

## 6. Server authority and anti-cheat

| Decision | How |
|---|---|
| **Identity** | Every socket is authenticated at the handshake. Race and queue events require a signed-in user, and each action applies to that user's own seat. A submission must come from the attempt's owner. The race also checks that the attempt is the one it issued to that player |
| **Start** | Private and public rooms: as soon as a second player is seated. Matched races: as soon as they are created. Either way the server calls `startCountdown`, which chooses the text and issues every racer's test at the same `countdownStartedAt`; players who join during the countdown are issued theirs by `issueMissing` against the same text and `startsAt` |
| **Countdown and timing** | The server sets `countdownStartedAt`, `startsAt = now + 5 s` and `endsAt = startsAt + timeLimit`, and schedules the start and the end on its own timers. Clients estimate their clock offset with `time:ping` (NTP-style: the lowest-RTT sample of five), count down to `startsAt` on the server's clock, so every screen shows 3-2-1-GO together. The countdown disappears at the start and no race timer is shown while racing (the server still enforces `endsAt`). Typing is blocked until `startsAt` |
| **Passage** | Chosen by the server while the room waits (and again after a settings change), and shown to everyone in the lobby as `RoomState.preview`; matched races choose it at the countdown: common words generated from a server seed, or a random active prose passage from the database. Every player gets exactly the same text as an issued test (`context = COMPETITION`) |
| **Live progress** | Replayed and validated on the server (§4) |
| **End** | When every player still racing has a result, or at `endsAt` + 10 s grace |
| **Scores** | Never taken from the client. Players submit their keystroke log to `POST /tests/:id/submit`, which replays it against the issued text, re-scores it and runs the integrity checks (paste, bulk inserts, machine-like rhythm, impossible speed, more time than had passed). For races, two more flags apply. `RACE_PROGRESS_REJECTED` means the live progress was rejected. `RACE_STREAM_MISMATCH` means the submitted log doesn't continue what was streamed live, so a different run can't be swapped in afterwards. A flagged run is stored but not verified |
| **Ranking** | `rankRace` (`packages/shared/src/race/ranking.ts`): verified runs that completed the text come first, by wpm and then accuracy. Verified partial runs follow, by correct characters. Flagged runs, missing results and players who left are not placed |
| **Persistence** | Written by the server at lifecycle boundaries only (§8) |

### What this can and cannot prove

These checks bound what a client can claim. A result is consistent with keystrokes that:
- were replayed by the server against the issued text;
- streamed in order during the race;
- took no less time than the server measured;
- never went faster than a human can type.

Fabricated scores, impossible speeds, pasted or appended text, edited logs and swapped runs are therefore rejected or flagged.

They cannot prove that a person typed each character. A browser is fully controlled by its user, and a script that generates plausible keystrokes at human speed and rhythm, in real time, produces a log that is indistinguishable from real typing. The same goes for a macro keyboard, or another person at the keyboard. The heuristics (rhythm uniformity, speed outliers) catch crude automation, and false positives are possible, which is why flagged runs are kept for review rather than deleted. Stronger assurance would need signals the browser can't provide (proctoring, hardware attestation). TypingLab does not claim perfect cheat prevention.

## 7. Reliability

| Situation | Behaviour |
|---|---|
| **Disconnects** | A player whose last socket closes shows as "Reconnecting…". In the lobby or countdown they keep their seat for 30 s; after that they leave. A countdown left with fewer than two players goes back to `WAITING`, or is cancelled for a matched race. During a race the seat is kept until the end, because results arrive over HTTP. A player who never comes back is unplaced (`DNF`) when the server's end timer fires. A search ends when the user's last socket closes |
| **Reconnection** | socket.io-client reconnects automatically, and `connectionStateRecovery` (15 s) restores short drops. On any new connection the server resubscribes the user to their room and resends the room state and their assignment. Live progress resumes from the server's count (§4) |
| **Cancellation** | Everyone leaving, an idle lobby, or a failing server timer cancels the room (`CANCELLED`, `endedAt`, code released). A cancelled race stores no results |
| **Duplicate submissions** | The test endpoint accepts one submission per attempt (`409` afterwards), the race records one result per player, and results are stored per (participant, round) under a unique constraint |
| **Exactly-once results** | `raceRepository.finish` completes the competition only if it is still `IN_PROGRESS`, and writes the standings in the same transaction. A second finish, from the end timer after the last submission or from a process whose race was already closed, writes nothing. In-process, `finish` also checks and sets the state synchronously before any I/O |
| **Server restart** | Live rooms and the queue are in memory, so a restart loses them, but no stored history is lost. At boot, `cancelOrphaned` closes every race the previous process left `LOBBY` or `IN_PROGRESS`. Its `ended_at` is never set before `started_at`, even if the clock moved backwards. Late submissions for such races are stored as plain tests, and the closed race never gets results. Clients find the room gone and are told so. Searches in progress simply end (matchmaking records are written only when a search resolves) |

## 8. What is stored

| Moment | Write |
|---|---|
| Room created | `Competition`: `QUICK`/`PUBLIC` (public room), `QUICK`/`LINK` (matched race) or `PRIVATE`/`LINK`, `status LOBBY`, `roomCode`, host, language, and the settings plus `maxPlayers` |
| Settings changed | `Competition.settings` |
| Countdown begins | One `CompetitionParticipant` per player (removed again if the countdown falls back to the lobby), and one issued `TypingAttempt` per player |
| Race starts | `status IN_PROGRESS`, `startedAt` |
| Player leaves mid-race | Participant `status LEFT`, `leftAt` |
| Race finishes | Once, in one transaction: `status COMPLETED`, `endedAt`, `roomCode` null; each participant's `status` and `finalPlace`; a `CompetitionResult` (round 1) with `place`, `status` and the `attemptId` that holds the scored run |
| Race cancelled | `status CANCELLED`, `endedAt`, `roomCode` null |
| Search resolved | `MatchmakingRecord`: queued and resolved times, skill at queue time, outcome, competition |

Race runs are ordinary typing attempts. They appear in the player's history and analytics like any other test, and only verified runs count.

**History.** `GET /races/history` lists the user's completed races, newest first: place, status, wpm, accuracy, players and winner. `GET /races/results/:id` returns one race's stored standings, to its participants only (404 for anyone else).

## 9. Room state: in memory now, Redis when there is more than one instance

Live state (rooms, readiness, timers, live trackers, the queue) is held in memory in the single API process. This is a deliberate first-version choice. One instance needs no shared state, there is no network hop per keystroke batch, and there is no Redis dependency to run locally. The durable facts are in PostgreSQL. See §7 for what a restart means.

To run several API instances:

1. Add `@socket.io/redis-adapter`, so room broadcasts and per-user channels reach sockets on every instance, and use sticky sessions at the load balancer.
2. Give each room an owning instance, with a Redis key `race:room:<code> → instance` and a TTL heartbeat. Route room commands and progress batches to the owner. Only the owner runs the room's timers and live trackers.
3. Move the registry maps (code → room, user → room, attempt → room) and the public-room index to Redis hashes and sorted sets.
4. Move the queue to Redis: a sorted set per language keyed by skill, with matching done by one elected instance (or a Lua script) so groups are still formed atomically.
5. Presence (`socketsOf`) comes from the adapter's `fetchSockets` instead of the local adapter.

The `RaceBroadcaster` and `QueueBroadcaster` interfaces already separate the services from Socket.IO, so steps 1 and 5 change only `sockets/index.ts`.

## 10. Web client

| | |
|---|---|
| `/race` | The multiplayer lobby. Header: "Multiplayer", how many languages and who is online, Create room, and the Quick Join split button (its menu picks the language and shows who waits in each). Faces of players in public rooms and races. "Join now": rooms waiting for players with their language, players, start countdown and Join, link-only rooms shown locked, a language filter (every 3 s), and "Racing now" with a show/hide list of running races. "Races played": finished races per language for today, yesterday, 7 and 30 days with each language's share (`GET /races/played`). Below: ranked quick match (with the live search status), join with a code, and the history. Create room is a dialog: language, a room-size slider (2–20), Public or Link only, and optionally the text and time limit |
| `/race/[code]` | The room. A header with the room's name and language, chips for the text and size, and Back to lobby; a status bar with what the room waits for ("Waiting for a 2nd player", "Starting…"), the player count, the invite link (link-only rooms) and the start rule ("Starts when a 2nd player joins"). Lobby: the racers' lanes and the race text, blurred. The host of a link-only room can open the room settings. Race: a large 3-2-1-GO countdown overlay on the server's clock (hidden once the race starts; no race timer), the text on the shared engine (`IssuedTestRunner`) with a live caret for every other racer in their own colour ("Racer carets", on by default) and each racer's own typing effect (`RacePlayer.effect`, from their settings: an effect, `random` or `none`) played lightly in their colour on the characters their caret passes, at most 6 per update; random effects follow the character's position, so every screen shows the same effect ("Rivals' effects" turns them off), and the track: a lane per racer with their character (`race-character.tsx`: Runner, Fox, Robot, Rocket or their profile picture, chosen in Settings → Race and sent to the room as `RacePlayer.character`) running towards the flag over a trail of the distance covered, with live position, progress and wpm; your lane is highlighted, and finishers get their medal colour and place. Crowds share one track. Characters run a CSS stride cycle whose pace follows their wpm, with optional dust and speed lines, and pose (idle, run, win). Positions are driven per frame by `useRacerGlide` (`lib/racer-glide.ts`): speed measured from successive standings, extrapolated at most 600 ms ahead and eased, written to a CSS variable, so every client draws the same server positions smoothly without re-rendering. Motion off or reduced motion: still poses, no gliding. Auto picks lanes for up to 8 racers on a wide screen; the choice (Auto, Lanes, Compact) is remembered on the device. A gear next to the track opens the display settings (font, text size, lines shown, caret, motion, typing effects, race character and animation: smooth, bouncy or minimal; trail, dust, speed lines), which are the player's typing preferences, also in the quick settings (Race tab) and Settings → Typing. After the race (`race-finish.tsx`): a celebration for the player's own place (`finish-celebration.tsx`: fireworks and golden confetti with a trophy for 1st, rising silver sparkles and a swinging medal for 2nd, bronze confetti cannons and a flipping badge for 3rd, a ring drawing round the place otherwise; particles on one canvas for a few seconds, none with motion off or reduced motion), a headline with the player's place ("You won!", "2nd place"), Quick Join (a ghost race: Race the ghost again too); the player's speed, accuracy, time, races and words; "Speed during the race", a line chart of the player's wpm over time (3 s rolling window from `trace`) against the winner's or the runner-up's, with the player's average and peak, a hover/keyboard tooltip and a table view; a podium of the top three; the ranking (place, player, wpm, accuracy, time, races, rating change, "fastest" and "most accurate" badges, unverified runs marked); and the achievements the race unlocked. Players without a photo get an avatar with their initials on a gradient derived from their name |
| `/race/history` | Finished races, paginated |
| `/race/results/[id]` | One race's stored standings |

Every page needs a session (the `proxy.ts` matcher redirects to sign-in). Socket logic lives in hooks (`features/multiplayer/hooks`: connection, room, live progress, matchmaking). Pure helpers live in `features/multiplayer/lib` and are unit tested. Components only render.

## 11. Tests

- `packages/shared/src/race/race.test.ts`: the state machine, the final ranking, live positions and character counting.
- `apps/server/src/modules/race/race.live.test.ts`: the progress validator. It covers valid batches and stats, gaps and resends, and each rejection: conflicting resends, backwards times, appends, pastes, malformed sequences, early typing, impossible speed, and claiming more time than has passed. It also covers stream/submission consistency.
- `apps/server/src/modules/race/race.queue.test.ts`: skill ranges widening over time, matching with and without history, language separation, group size, and that each player is in at most one group whose members all accept each other.
- `apps/server/src/modules/race/race.room.test.ts`: room rules (readiness, limits, host migration, players who leave mid-race).
- `apps/server/src/modules/race/race.flow.test.ts`: real sockets against a real HTTP server and database, with short timings and a server clock the test can move forward. It covers:
  - authentication and validation;
  - a two-player race from lobby to stored results, with live standings, late joining refused and duplicate submissions refused;
  - exactly-once persistence, history and participant-only results;
  - anti-cheat: impossible, malformed and swapped runs end up unverified and unplaced;
  - rate limiting;
  - two simultaneous races;
  - a mid-race reconnect with progress resuming, and a player who vanishes (the race ends on its timer with that player unplaced);
  - cancellation;
  - server-restart recovery (orphaned races closed, and no results stored for them afterwards);
  - lobby reconnects and settings;
  - matchmaking: matched, closed to others, no double queueing, cancelled when an opponent leaves during the countdown; searches ending by cancel, disconnect and timeout, all recorded; searches ending when the player opens a room.
- `apps/web/src/features/multiplayer/lib/race.test.ts`: race phases from server timestamps, the clock offset, and formatting.

# Multiplayer races

Phase 10 adds real-time typing races at `/race`. Socket.IO runs on the existing Express HTTP server (one process, one port, one deploy). The server owns every decision that matters: when a race starts, the text, when it ends, the scores, the ranking and what is stored. Clients send intentions (join, ready, start) and keystrokes. They display what the server tells them.

```
browser ──WSS (Socket.IO)──► sockets/  auth handshake · event validation · rate limits
   │                             │
   │                             ▼
   │                      RaceService ──► RaceRoom (state machine, players, host, readiness)
   │                             │    └─► RoomRegistry (rooms by code / user / attempt, in memory)
   │                             ├─► tests.repository.issueAttempt  (one issued test per player)
   │                             └─► race.repository  (Competition rows: lifecycle and results)
   │
   └──HTTPS POST /tests/:id/submit ──► re-scored, integrity-checked ──► RaceService.recordResult
```

## 1. Competition states

`packages/shared/src/race/state.ts` defines the state machine. `transition(from, to)` throws `InvalidTransitionError`, and `RaceRoom.moveTo` turns that into an `INVALID_STATE` error for the client. No other code assigns a state.

| From | Allowed to | When |
|---|---|---|
| `WAITING` | `READY`, `CANCELLED` | At least two players, all of them ready / everyone left, or the lobby sat idle |
| `READY` | `WAITING`, `COUNTDOWN`, `CANCELLED` | Someone became unready, joined or left / the host started (private) or automatically (public) |
| `COUNTDOWN` | `IN_PROGRESS`, `WAITING`, `CANCELLED` | `startsAt` was reached / players left and fewer than two remain |
| `IN_PROGRESS` | `FINISHED`, `CANCELLED` | Everyone still racing has submitted, or `endsAt` + the grace period passed |
| `FINISHED`, `CANCELLED` | none | Final |

The room code is released when a race reaches a final state. The finished room stays in memory for 5 minutes, so late reconnects still see the results.

## 2. Rooms

| | |
|---|---|
| **Public rooms** | `room:quick` joins the oldest open public room in the language with a free seat, or opens a new one. Public rooms use the default settings and start by themselves once everyone is ready. `GET /races/public` lists them for the lobby |
| **Private rooms** | `room:create` makes a room that only its code reaches. The host chooses the text (common words or a prose passage), word count, time limit and player limit, and starts the race |
| **Room codes and invitation links** | Six characters from an alphabet without look-alikes (no `0/O`, `1/I/L`), generated with `crypto.randomInt`. The invitation link is `/race/<code>`, and opening it joins the room |
| **Limits** | 2–10 players (`RACE_LIMITS`). Nobody can join after the countdown has begun |
| **Host** | The creator. When the host leaves, the player who has been seated longest and is still connected takes over |
| **Readiness** | Each player toggles ready. Any settings change makes everyone confirm again |
| **One room per player** | Joining or creating a room leaves the previous one |

A user may have several tabs open. All their sockets join a per-user channel (`user:<id>`) and follow the room channel (`race:<code>`).

## 3. Events

The contract is typed in `packages/shared/src/contracts/socket.ts`, and the payload schemas are in `contracts/race.ts`. Every client event is validated with its Zod schema (strict objects, so unknown keys are rejected) before any handler runs.

| Client → server | Ack | |
|---|---|---|
| `time:ping { clientSentAt }` | `{ clientSentAt, serverTime }` | Clock sync. Visitors may use it |
| `room:create { visibility, maxPlayers, settings }` | `RoomState` | |
| `room:join { code }` | `RoomState` | Idempotent for a seated player (resubscribes after a reconnect) |
| `room:quick { language }` | `RoomState` | |
| `room:leave {}` | `null` | |
| `room:ready { ready }` | `RoomState` | Lobby only |
| `room:start {}` | `RoomState` | Host only, from `READY`, private rooms |
| `room:settings { settings, maxPlayers? }` | `RoomState` | Host only, lobby only. Only the fields sent change |
| `race:progress { chars }` | none | Fire-and-forget |

Acknowledgements are `{ ok: true, data }` or `{ ok: false, error: { code, message } }`. The codes are `UNAUTHORIZED`, `VALIDATION_FAILED`, `NOT_FOUND`, `ROOM_FULL`, `INVALID_STATE`, `FORBIDDEN`, `RATE_LIMITED` and `INTERNAL_ERROR`. A handler error never crashes the socket. Unexpected errors are logged and reported as `INTERNAL_ERROR`.

| Server → client | |
|---|---|
| `session:ready { socketId, serverTime, signedIn }` | Sent after every connection |
| `session:expired` | The access token behind the connection expired; the server then disconnects |
| `room:state` | The whole room after every change: players (host, ready, connected, progress, result, place, outcome), settings and the server timestamps |
| `race:assignment` | Private to one player: their issued test (`attemptId`, `seed`, `setup`) plus `startsAt` and `endsAt`. Sent again after a reconnect |
| `race:progress { username, progress }` | One player's progress (0–1). Volatile: dropped under backpressure, because the next update supersedes it |

**Rate limits.** Each socket and event has a token bucket: 2 requests a second with bursts of 5 for room events, and 8 a second for progress. Requests over the limit are refused with `RATE_LIMITED`, or dropped in the case of progress. `maxHttpBufferSize` is 32 kB.

## 4. Authentication and connections

- **Handshake.** `sockets/auth.ts` checks the `Origin` against `CORS_ORIGINS` (`FORBIDDEN_ORIGIN`) and then reads the access token from the HTTP-only access cookie or an `Authorization: Bearer` header. No token gives an anonymous socket, which can only sync clocks. An invalid or expired token refuses the connection with `UNAUTHORIZED`.
- **Token expiry.** Access tokens are short-lived. When the token expires, the server emits `session:expired` and disconnects. The web client (`use-race-connection.ts`) then renews the session through `POST /auth/refresh` and reconnects. It does the same when a connection made before sign-in reports `signedIn: false`, or when the handshake is refused.
- **Heartbeats.** Engine.IO pings every 10 s and drops a client that stays silent for 5 s longer.
- **Reconnection.** socket.io-client reconnects automatically, and `connectionStateRecovery` (15 s) restores short drops transparently. On any new connection the server resubscribes the user to their room and resends the room state and their assignment.
- **Disconnects.** A player whose last socket closes shows as disconnected. In the lobby or countdown they keep their seat for 30 s. After that they leave the room, and a countdown left with fewer than two players goes back to `WAITING`. During a race they keep their seat indefinitely, because results arrive over HTTP and a dropped socket doesn't cost the race.

## 5. Server authority and timing

| Decision | How |
|---|---|
| **Start** | Private rooms: the host's `room:start` from `READY`. Public rooms: automatically on `READY`. Either way the server calls `startCountdown` |
| **Countdown** | The server sets `countdownStartedAt`, `startsAt = now + 5 s` and `endsAt = startsAt + timeLimit`, and schedules the start on its own timer. Clients estimate their clock offset with `time:ping` (NTP-style: the lowest-RTT sample of five) and count down to `startsAt` on the server's clock. The text is shown during the countdown, but typing is blocked until `startsAt` |
| **Text** | Chosen by the server at the countdown: common words generated from a server seed, or a random active prose passage from the database. Every player gets the same text as a custom test with `timeLimitSeconds`, issued with `context = COMPETITION` |
| **End** | When every player still racing has a result, or at `endsAt` + 10 s grace on a server timer |
| **Scores** | Not sent over the socket. Players submit their keystroke log to the regular `POST /tests/:id/submit`, which replays it, re-scores it and runs the integrity checks. The service then reports the result to the race (`race.results.ts`). Client-claimed WPM, accuracy and completion are never used. Progress messages drive the progress bars only: they are clamped to the text length, can't go backwards, and are ignored for results |
| **Ranking** | `rankRace` (`packages/shared/src/race/ranking.ts`): verified runs that completed the text come first, by WPM and then accuracy. Verified partial runs follow, by correct characters. Flagged runs, missing results and players who left are not placed |
| **Persistence** | Written by the server at lifecycle boundaries only (see §7) |

All server timers are unref'd. A failing timer callback cancels that room instead of crashing the process.

## 6. Room state: in memory now, Redis when there is more than one instance

Live room state (players, readiness, timers, progress) is held in memory by `RoomRegistry` in the single API process. This is a deliberate first-version choice. One instance needs no shared state, there is no network hop per keystroke, and there is no Redis dependency to run locally. The durable facts are in PostgreSQL. A restart therefore loses live rooms but no history: at boot, `cancelOrphaned` closes any `LOBBY` or `IN_PROGRESS` race rows that a previous process left behind.

To run several API instances:

1. Add `@socket.io/redis-adapter`, so room broadcasts and per-user channels reach sockets on every instance, and use sticky sessions at the load balancer.
2. Give each room an owning instance, with a Redis key `race:room:<code> → instance` and a TTL heartbeat. Route room commands to the owner. Only the owner runs the room's timers.
3. Move the registry maps (code → room, user → room, attempt → room) and the public-room index to Redis hashes and sorted sets. Matchmaking (`room:quick`) then becomes an atomic pop from a Redis set.
4. Presence (`socketsOf`) comes from the adapter's `fetchSockets` instead of the local adapter.

The `RaceBroadcaster` interface already separates the service from Socket.IO, so steps 1 and 4 change only `sockets/index.ts`.

## 7. What is stored

| Moment | Write |
|---|---|
| Room created | `Competition`: `QUICK`/`PUBLIC` or `PRIVATE`/`LINK`, `status LOBBY`, `roomCode`, host, language, and the settings plus `maxPlayers` |
| Settings changed | `Competition.settings` |
| Countdown begins | One `CompetitionParticipant` per player (removed again if the countdown falls back to the lobby), and one issued `TypingAttempt` per player |
| Race starts | `status IN_PROGRESS`, `startedAt` |
| Player leaves mid-race | Participant `status LEFT`, `leftAt` |
| Race finishes | In one transaction: `status COMPLETED`, `endedAt`, `roomCode` null; each participant's `status` and `finalPlace`; a `CompetitionResult` (round 1) with `place`, `status` and the `attemptId` that holds the scored run |
| Race cancelled | `status CANCELLED`, `endedAt`, `roomCode` null |

Race runs are ordinary typing attempts. They appear in the player's history and analytics like any other verified test.

## 8. Web client

| | |
|---|---|
| `/race` | Quick race, create a private room, join with a code, and the list of open public rooms (refreshed every 5 s) |
| `/race/[code]` | The room: invite code and copy-link button, settings (editable by the host), players with host, ready and connection status, ready and start controls, a countdown on the server's clock, the race itself on the shared engine (`IssuedTestRunner`) with live progress bars, and the final ranking |

Both pages need a session (the `proxy.ts` matcher redirects to sign-in). Socket logic lives in hooks (`features/multiplayer/hooks`). Pure helpers live in `features/multiplayer/lib` and are unit tested. Components only render.

## 9. Tests

- `packages/shared/src/race/race.test.ts`: the state machine and the ranking rules.
- `apps/server/src/modules/race/race.room.test.ts`: room rules (readiness, limits, host migration, players who leave mid-race).
- `apps/server/src/modules/race/race.flow.test.ts`: real sockets against a real server and database. It covers authentication (visitor, forged token, foreign origin), payload validation, creating and joining by code, full rooms, the state machine (start before ready, a non-host start), the countdown and assignments, clamped progress, server-side scoring and ranking from real submissions, persistence, leaving a finished room, settings, reconnecting within the grace period, seat release after it, public matchmaking with auto-start and fallback to the lobby, and rate limiting.
- `apps/web/src/features/multiplayer/lib/race.test.ts`: race phases from server timestamps, the clock offset, and progress counting.

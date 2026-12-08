# TypingLab — Phase 0: Architecture & Implementation Plan

Status: **approved**. Phases 1–3 (foundation, database, backend API foundation) are implemented; see the root README for the current layout.

---

## 1. What exists today

| Item | Finding |
|---|---|
| Repository (`D:\Claude`) | Empty. No code, no `package.json`, not a git repo. Nothing to preserve or migrate. |
| Design source | `TypingLab Design System.pdf` (18 pages of flattened screen mockups, OCR text layer only — no tokens or components exported). |
| Local toolchain | Node 24.16, npm 11.13, PostgreSQL 17 (native), Memurai 8.1 (Redis-compatible, native), git 2.54. **No Docker, no pnpm.** |

Consequences:
- Conventions are set by us. I propose **npm workspaces** (already installed) rather than pnpm/Turborepo.
- Docker files will be written (`docker-compose.yml` for Postgres + Redis + api + web) for reproducibility/deploy, but local dev runs against the native Postgres 17 and Memurai so you are not blocked on installing Docker.

---

## 2. What the design system tells us

### 2.1 Screen inventory → routes

| PDF page | Screen | Route | Shell |
|---|---|---|---|
| 1–3 | Landing (hero with live mini-test, how it works, Grid Board, Arena, Academy, Progress, footer) | `/` | Marketing top nav |
| 4 | Typing test (Time/Words/Quote/Code · 15/30/60/120 · Punctuation/Numbers, finger guide, shortcut hints) | `/test` | Minimal top nav (fades while typing) |
| 5 | Practice setup (Weak keys / Timed / Quotes / Code, length, focus keys, stop-on-error, board mode, summary) | `/practice` | App sidebar |
| 6 | Result (PB badge, WPM/acc/raw/consistency/chars, speed chart wpm+raw+error dots, heatmap, "two keys cost you N wpm", drill CTA) — shown in **dark** theme | `/result/[id]` | Minimal |
| 7 | Home dashboard (greeting, suggested drill, avg speed, accuracy, rating, daily goal, streak calendar, recent tests) | `/home` | App sidebar |
| 8 | Analytics (filters 30d/90d/All, export, KPIs, speed over time, key heatmap, best by mode, history table) | `/analytics` | App sidebar |
| 9 | Arena (live ranked race, quick match searching, private room card, weekly leaders) | `/arena`, `/arena/race/[id]` | Top nav |
| 10 | Private room (name, code K7QX, seats, room settings: text/rounds/who can join, chat) | `/arena/room/[code]` | App sidebar |
| 11 | Academy course (unit, lessons w/ locked state, finger diagram, unlock grid, other courses) | `/academy`, `/academy/[course]/[unit]` | App sidebar |
| 12 | Achievements (level/XP, streak, records, weekly challenges) | `/achievements` | App sidebar |
| 13 | Public profile (@handle, location, rating, PBs, rating chart, rivals, records, Challenge/Follow) | `/u/[username]` | App sidebar |
| 14 | Admin operations (KPIs, tests/hour, service health, moderation queue with anti-cheat reasons) | `/admin` | App sidebar |
| 15 | Mobile: home, test, result, race with bottom tab bar (Home/Test/Arena/You) | responsive | Bottom tabs |
| 16 | Sign up (Google, GitHub, email + username availability) | `/signup`, `/signin` | Split auth |
| 17 | Leaderboard (Season 4 · week 49, Global/Country/Friends × Today/Week/Season, podium, tier progress) | `/leaderboard` | App sidebar |
| 18 | Settings / Typing (Account, Typing, Keyboard, Appearance, Notifications, Privacy; theme, font, caret, motion, live stats, layout, board mode, sound, danger zone) | `/settings/[section]` | App sidebar |

Global: **⌘K command palette**, **N** = new test, **Tab** restart, **Esc** settings, **K** keyboard mode. Light / Dark / System theme.

### 2.2 Visual tokens (sampled from the mockups)

| Token | Light | Dark |
|---|---|---|
| `bg` | `#F8F8F4` (warm off-white) | `#0C0C10` |
| `surface` | `#FCFCFC` | `#141418` |
| `surface-muted` (key caps, segmented controls) | `#F0F0EC` | `#18181C` |
| `border` | `#E4E4E0` | `#1C1C28` |
| `accent` | `#3040F4` (electric blue) | `#7480FC` (periwinkle) |
| `accent-soft` (highlight rows, chips) | `#ECF0FC` | `#181824` |
| `error` | red (~`#E5484D`) | same |
| `success` / rating up | green (~`#2E9E6A`) | teal for "raw" series |

Type: geometric grotesk for UI (Inter fits), **monospace for typed text** (wide-tracked, JetBrains Mono / Geist Mono class), large tabular numerals for stats. Generous whitespace, 1px borders, small radii (~8px), almost no shadows except the floating test card.

### 2.3 Signature components to build once and reuse

- **GridBoard** — the keyboard. Modes: `guide` (next key + finger), `heat` (dot size = error rate, tint = latency), `minimal`, `compact` (single row, appears on hesitation), `unlock` (Academy learned/learning/locked). Used on ~9 screens, so it is the single most important UI component.
- **TypingSurface** — text renderer with caret (underline/bar/block, smooth), correct/incorrect/pending states, word-error underline, RTL support.
- **StatBlock**, **SegmentedControl**, **Kbd** hint, **SpeedChart** (wpm + raw + error markers + tooltip + "view as table"), **RaceLane**, **StreakCalendar**, **Sparkline**, **Avatar initials**, **TierBadge** (Gold II · 1856).

### 2.4 Things the design adds beyond the brief

These are in the mockups and I'll treat them as in-scope unless you say otherwise: **OAuth (Google, GitHub)**, **seasons & tiers** (Gold II, weekly reset), **XP / levels**, **weekly challenges**, **rivals** (head-to-head record), **room chat**, **best-of-N rounds**, **watch replay**, **admin moderation queue with anti-cheat reasons**, **service-health panel**, **country leaderboard**.

---

## 3. System architecture

```
                      ┌─────────────────────────────────────────┐
 Browser              │ apps/web  (Next.js App Router, TS)       │
 ─────────            │  • RSC pages for SEO/public (/, /u/x,    │
  React Query  ◄─────►│    /leaderboard)                         │
  Zustand             │  • Client islands for typing, race, etc. │
  socket.io-client    │  • No business logic beyond UX scoring   │
                      └───────────────┬─────────────────────────┘
                     HTTPS (REST, cookies)   │   WSS (Socket.IO)
                      ┌───────────────▼─────────────────────────┐
                      │ apps/server  (Express + Socket.IO, TS, Zod) │
                      │  modules/                                │
                      │   auth  users  tests  analytics practice │
                      │   academy  arena(rest)  leaderboard      │
                      │   social  achievements  admin  coach     │
                      │  realtime/  (socket handlers: race, room,│
                      │   matchmaking)                           │
                      │  jobs/  (in-process scheduler at first)  │
                      └──────┬──────────────────────┬───────────┘
                             │ Prisma               │ ioredis
                      ┌──────▼──────┐        ┌──────▼──────┐
                      │ PostgreSQL  │        │   Redis     │
                      │ source of   │        │ ephemeral & │
                      │ truth       │        │ hot state   │
                      └─────────────┘        └─────────────┘

 packages/shared  — imported by BOTH web and api:
   • Zod schemas (request/response + socket event payloads) → one contract
   • scoring engine (pure TS): keystroke log → wpm/raw/acc/consistency/per-key stats
   • text generators (seeded PRNG), word lists, mode definitions
   • rating math, tier table, constants
```

### Repository layout

```
/apps
  /web            Next.js 15 App Router
    /app          routes (marketing), (app) group w/ sidebar, (focus) group for test/race
    /components   ui/ (primitives) · typing/ · board/ · charts/ · arena/
    /features     per-domain hooks (useTypingSession, useRace…), query keys, stores
    /lib          api client, socket client, theme
  /api
    /src
      /modules/<domain>/  router.ts · service.ts · schemas.ts (re-export shared) · *.test.ts
      /realtime/          io.ts · race.handlers.ts · room.handlers.ts · matchmaking.ts
      /lib/               prisma.ts · redis.ts · auth.ts · errors.ts · logger.ts
      /jobs/
    /prisma/schema.prisma, seed.ts
/packages
  /shared         zod schemas, engine, text, rating
/docs
docker-compose.yml, .env.example
```

Rule of thumb: **a module = router + service + schemas**. No repository layer, no DI container; services call Prisma directly. Abstractions get added only when a second implementation actually exists.

### Why the API is one process (for now)

Express and Socket.IO share one Node process and one HTTP server: shared auth/cookie parsing, one deploy, no inter-service traffic. Live race rooms are held in memory for the first version. The race service talks to Socket.IO only through a small broadcaster interface, so splitting into N instances behind a sticky load balancer later means adding the Socket.IO Redis adapter and Redis-backed room ownership, without changing the room logic ([MULTIPLAYER.md §6](MULTIPLAYER.md#6-room-state-in-memory-now-redis-when-there-is-more-than-one-instance)).

---

## 4. Boundaries — who owns what

| Concern | Frontend (web) | REST API | Socket.IO | PostgreSQL | Redis |
|---|---|---|---|---|---|
| Rendering, caret, input capture | ✅ owns | | | | |
| Live score display during a solo test | ✅ computes (shared engine) | | | | |
| **Official** score of a solo test | displays | ✅ recomputes from keystroke log | | ✅ stores | |
| Test text | requests | ✅ issues signed test (seed + text hash) | | text corpora | test tokens (TTL) |
| Auth | holds nothing (HTTP-only cookies) | ✅ issue/refresh/revoke JWT | ✅ verifies cookie at handshake | users, sessions | |
| Settings, profile, history, analytics | React Query cache | ✅ CRUD/aggregations | | ✅ | |
| Matchmaking queue | shows state | `POST /arena/queue` optional | ✅ join/leave/match events | | ✅ sorted set by rating |
| Room lifecycle (lobby, seats, chat) | | create room (REST) | ✅ all live events | final record | ✅ room hash, TTL |
| Race clock & countdown | renders server time | | ✅ **authoritative** | | ✅ race state |
| Race progress | sends keystroke batches | | ✅ validates, broadcasts | | ✅ per-player progress |
| Race result & rating change | displays | | ✅ emits | ✅ Race, Participant, RatingHistory | |
| Leaderboards | | ✅ read | push on change (optional) | ✅ source of truth | ✅ sorted-set cache |
| AI coach | | ✅ `/coach` (calls LLM server-side only) | | stores advice | rate limit |

**Contract rule:** every REST body and every socket payload has a Zod schema in `packages/shared`. API validates on input; web infers types from the same schema. Nothing crosses a boundary unvalidated.

### REST surface (first cut)

> The implemented v1 surface, its conventions and the server layering are documented in [API.md](API.md). The list below is the original target plan.

```
POST /auth/signup | /auth/signin | /auth/signout | /auth/refresh
GET  /auth/oauth/:provider , /auth/oauth/:provider/callback
GET  /me · PATCH /me · GET/PATCH /me/settings · GET /users/:username · GET /users/check-username
POST /tests/start            → { testId, token, seed, text | textRef, config, expiresAt }
POST /tests/:id/submit       → { keystrokes[], clientResult } → { result, pb?, achievements[] }
GET  /tests/:id · GET /me/tests?mode&range&cursor
GET  /me/analytics/summary | /timeseries | /keys | /bigrams | /words
GET  /practice/recommendation · POST /practice/drill (generate personalized text)
GET  /academy/courses · /courses/:slug · POST /academy/lessons/:id/attempt
GET  /exams · POST /exams/:id/start · POST /exams/attempts/:id/submit
GET  /challenges/daily · /challenges/weekly · GET/PUT /me/goals
GET  /achievements · /me/achievements
GET  /leaderboard?scope=global|country|friends&window=today|week|season&mode
POST /arena/rooms → { code } · GET /arena/rooms/:code · GET /arena/races/:id
GET/POST/DELETE /friends ... · /friends/requests
POST /coach/advice
GET  /admin/metrics · /admin/flags · POST /admin/flags/:id/(review|invalidate)
GET  /health
```

### Socket.IO namespaces/events (first cut)

> Superseded by what Phase 10 built: see [MULTIPLAYER.md §3](MULTIPLAYER.md#3-events). The sketch below is kept as the original plan (matchmaking queues, chat and ratings are still to come).

```
namespace /arena  (auth required; guests allowed for unranked private rooms)
 client → server:  queue:join {mode}, queue:leave
                   room:join {code}, room:leave, room:ready {ready}, room:settings {...}, room:chat {text}, room:start
                   race:progress {raceId, seq, keystrokes[]}   (batched every ~150ms)
                   race:finish {raceId, seq}
                   time:ping {t0}
 server → client:  time:pong {t0, ts}
                   queue:status {waitedMs, range}, queue:matched {raceId}
                   room:state {...}, room:chat {...}
                   race:countdown {startsAt (server epoch ms), text, seed}
                   race:progress {players:[{id, charsCorrect, wpm, finishedAt?}]}   (server tick ~5 Hz)
                   race:result {standings, ratingDelta}
                   race:player-left / race:player-rejoined
```

---

## 5. Data model (Prisma, main entities)

```
User 1─1 UserSettings
User 1─* AuthSession (refresh-token family, device, revokedAt)
User 1─* OAuthAccount (provider, providerUserId)

TextSource  (kind: words|quote|code|lesson|exam|paragraph, language, difficulty, content/meta)
WordList    (language, name: english-1k, english-difficult, urdu-1k…, words[])

TestResult  ── the core fact table
  id, userId?, mode (time|words|quote|code|custom|practice|lesson|exam|race),
  variant (punctuation, numbers, numpad, reverse, memory, blind, no-backspace, alternating-hand…)
  config JSONB, language, durationMs, textHash, seed,
  wpm, rawWpm, accuracy, consistency, correctChars, incorrectChars, extraChars, missedChars,
  isPersonalBest, verified (bool), flagStatus, createdAt
TestResult 1─1 KeystrokeLog (compressed bytea; replay + re-scoring; retention-limited)
TestResult 1─* KeyStat     (key, presses, errors, totalLatencyMs)          ← per test
UserKeyStat  (userId, key, rolling 30/90d aggregates)                       ← fast heatmap
UserBigramStat (userId, bigram, presses, errors, avgLatencyMs)
PersonalBest (userId, mode, variantKey, language → testResultId)

Course 1─* Unit 1─* Lesson ; LessonProgress (userId, lessonId, bestWpm, bestAcc, completedAt, unlocked)
KeyUnlock (userId, key, state learned|learning)       ← Academy unlock grid
Exam (job typing / data entry / transcription, rules JSONB) 1─* ExamAttempt (→ TestResult)

DailyChallenge / WeeklyChallenge (date, definition JSONB) ; ChallengeProgress (userId, challengeId, progress, doneAt)
Goal (userId, type minutes|wpm|accuracy, target, period) ; DailyActivity (userId, date, minutes, tests) ← streaks
Achievement (code, name, criteria JSONB, xp) ; UserAchievement (userId, achievementId, unlockedAt, progress)
UserProgress (userId, xp, level, currentStreak, bestStreak)

Friendship (requesterId, addresseeId, status pending|accepted|blocked)   — "Follow" can be the same table with status
Season (number, startsAt, endsAt)
Rating (userId, seasonId, mode, rating, rd, volatility, gamesPlayed)   ← Glicko-2
RatingHistory (userId, seasonId, raceId, before, after)
Room (code, hostId, settings JSONB, visibility, createdAt, closedAt)    ← persisted only for history/invites
Race (id, roomId?, type ranked|unranked|private, textSourceId, seed, startedAt, endedAt, round)
RaceParticipant (raceId, userId, place, wpm, accuracy, finishedAt, dnf, ratingBefore, ratingAfter, testResultId)
Rival pairs derived from RaceParticipant via query/materialized view (no table needed initially)

Flag (testResultId|raceParticipantId, reason code, score, status open|cleared|invalidated, reviewerId)
AuditLog (actorId, action, target, meta)
CoachAdvice (userId, inputsHash, advice JSONB, createdAt)
```

Key relationships: everything a user types becomes a **TestResult** (solo test, practice drill, lesson, exam, race leg). Analytics, PBs, achievements, streaks and flags all hang off that one table, which keeps analytics queries simple.

---

## 6. Redis vs PostgreSQL

| Feature | Store | Why |
|---|---|---|
| Users, results, history, PBs, academy, achievements, friends, settings | **Postgres** | Durable relational data. |
| Analytics aggregates (UserKeyStat, bigrams, daily activity) | **Postgres** | Updated transactionally on submit; volume is fine. |
| Leaderboards (MVP) | **Postgres** (indexed query + 60s HTTP cache) | Good enough to thousands of users. Move to Redis ZSETs when it isn't. |
| Issued test tokens (anti-replay, expiry) | **Postgres** initially (row in `TestSession`) → Redis later | Can start in PG; trivial to move. |
| Rate limiting (auth, submit, coach) | **Redis** (fallback in-memory in dev) | Needs atomic counters w/ TTL. |
| Matchmaking queue | **Redis** (ZSET by rating + hash of waiting players) | Must be shared across instances, atomic pops. |
| Room lobby state, seats, chat | **In memory** now (Phase 10, one instance) → **Redis** (hash + TTL) at >1 instance | Ephemeral. A restart cancels open races; history is in Postgres. |
| Live race state (text, startsAt, per-player progress) | **In memory** now → **Redis** at >1 instance | Hot writes at 5–10 Hz/player; reconnection; multi-instance. |
| Socket.IO multi-instance fan-out | **Redis adapter** | Only needed at >1 API instance; added together with room ownership. |
| Presence / online friends | **Redis** (later) | |
| Leaderboard ZSET cache, "live races" counter for admin | **Redis** (later) | |

**Everything runs on Postgres only for now**, multiplayer included (single instance, live rooms in memory). Redis (Memurai locally) becomes required when the API scales out to several instances.

---

## 7. Phased implementation plan

Each phase ends with something runnable and tested. Phases are sized to be reviewable.

| Phase | Scope | Exit criteria |
|---|---|---|
| **1. Foundation** | npm workspaces, TS configs, ESLint/Prettier, `packages/shared` skeleton, Express app w/ Zod error handling, Prisma + first migration, Next.js app shell, **design tokens + Tailwind theme (light/dark/system)**, UI primitives, both shells (top nav, sidebar, mobile tabs), docker-compose, `.env.example`, Vitest. | `npm run dev` starts web + api; `/health` green; empty themed shells render. |
| **2. Typing engine & solo test** | Shared scoring engine (+ heavy unit tests), TypingSurface, GridBoard (guide/heat/minimal), `/test` with Time/Words/Quote/Code, 15/30/60/120/custom, punctuation/numbers, shortcuts, result page with SpeedChart + heatmap, guest mode (localStorage). English word lists + quotes + code snippets seed. | A guest can take any core test and see a correct result page. |
| **3. Accounts & persistence** | Email/password + JWT access/refresh in HTTP-only cookies, Google/GitHub OAuth, signup w/ username availability, `/tests/start` + `/tests/:id/submit` with **server re-scoring**, PBs, settings sync, guest results claimed on signup. | Results persist and re-score identically on the server. |
| **4. Analytics & improvement** | Home dashboard, Analytics page, per-key/bigram/word aggregates, streaks & daily goal, weak-key drill generator, Practice page, adaptive difficulty, daily challenges, rule-based coach insight ("two keys cost you 4 wpm"). | Dashboard numbers match stored data; drills target weak keys. |
| **5. Multiplayer** | Redis, Socket.IO, clock sync, private rooms (code/link, seats, ready, settings, chat, rounds), race screen, reconnection, quick unranked match. | 2–5 browsers race reliably incl. a mid-race reconnect. |
| **6. Ranked & leaderboards** | Glicko-2 ratings, seasons/tiers, ranked matchmaking (±70 widening), leaderboards (global/country/friends × windows), rating history, rivals. | Ranked race updates ratings & leaderboards. |
| **7. Academy & exams** | Courses/units/lessons, finger guide, unlock grid, touch-typing course content, data-entry/transcription/numpad/code courses, timed job exams with pass rules & certificates. | Complete one course end-to-end. |
| **8. Variants & languages** | Long-word, reverse, memory, blind, no-backspace, alternating-hand, stamina, numpad, difficult words; **Urdu** (RTL, Nastaliq font, IME/composition handling); Pashto-ready text pipeline. | Each variant has a scoring test. |
| **9. Social & gamification** | Public profiles, friends/follow, achievements & XP/levels, weekly challenges, shareable result cards (OG image), replay viewer. | |
| **10. AI coach, admin, hardening** | LLM coach (server-side, cached, rate-limited), admin ops + moderation queue, anti-cheat heuristics → flags, observability, load test of race path, deploy images. | |
| Later | Spectator mode, tournaments, Socket.IO horizontal scaling, Pashto. | |

---

## 8. Architectural risks & mitigations

### 8.1 Typing-score integrity (highest risk to a leaderboard product)

The client can never be trusted with a number. Mitigations, in layers:

1. **Server issues the test.** `POST /tests/start` returns a `testId`, PRNG `seed` and the text (or hash). The server knows exactly what text was typed against; tokens expire and are single-use (no replaying a good run).
2. **Client submits the keystroke log, not the score.** Log = `[dtMs, key, code, flags]` (compact, ~6 bytes/keystroke after compression). The server re-runs the **same `packages/shared` engine** and stores its own result. Client and server numbers are deterministic for the same log; a mismatch means tampering or a bug.
3. **Plausibility checks** (produce flags, don't silently reject): elapsed time vs. wall-clock between start and submit; inter-key interval variance (macros produce near-identical intervals — exactly the design's "Identical key intervals" reason); sustained WPM far above the user's 30-day average (the "62 wpm above average" reason); paste/drop events and `isTrusted=false` (the "Paste heuristic" reason); physically impossible bursts.
4. **Tiers of trust:** only verified, unflagged results reach public leaderboards and PBs on profiles; ranked races are fully server-observed (see 8.2). Admin can invalidate, which recomputes PBs/ratings.
5. Honest caveat: a determined cheater with a hardware/software keyboard emulator that adds human-like jitter cannot be fully detected. Heuristics + moderation + rating-based outlier review is the industry-standard ceiling.

### 8.2 Multiplayer synchronization

1. **Server-authoritative clock.** Clients run an NTP-style `time:ping` exchange (5 samples, take the min-RTT sample) to estimate offset. The server broadcasts `startsAt` as an absolute server epoch time ~3–5s ahead; every client counts down locally to the same instant regardless of latency.
2. **Server-authoritative progress.** Clients send keystroke batches with a monotonic `seq`; the server applies them to its copy of the race text, so the server — not the client — decides each player's correct-character count, WPM and finish time. Batches arriving out of order are rejected by `seq`; impossible deltas are flagged.
3. **Broadcast at a fixed tick** (~5 Hz) instead of on every keystroke, so N players cost O(N) messages per tick, not O(N²) per keystroke. Clients interpolate other players' bars.
4. **Finish ordering** uses server-received time of the final keystroke batch, adjusted by the client's measured offset and capped by RTT, to stay fair under modest latency differences.
5. **Reconnection.** Race state lives in Redis keyed by `raceId`; a player reconnecting within a grace window (e.g. 15s) re-joins the room, receives the full state snapshot and their own accepted position, and continues. After the window they are marked DNF (design: "Left the race").
6. **Race lifecycle as an explicit state machine** (`lobby → countdown → running → finishing → finished`) stored in Redis, with a server-side timeout so a race always ends even if every client vanishes. Rating updates happen once, idempotently, on `finished`.
7. **Horizontal scale:** a race is owned by the instance that created it (sticky sessions + Redis adapter for fan-out). Keeping per-race logic single-owner avoids distributed locks.

### 8.3 Other risks

| Risk | Mitigation |
|---|---|
| Timing accuracy in the browser | `performance.now()`, input handled on a hidden `<input>`/`contenteditable` with `beforeinput`, no React re-render per keystroke for the timing path (Zustand transient updates / refs). |
| Keyboard layouts (AZERTY, Dvorak) | Score on characters (`event.key`/input data), map heatmap by physical `event.code`. Layout setting changes the GridBoard labels only. |
| Urdu: RTL, ligatures (Nastaliq), IME composition, grapheme clusters | Engine compares by **grapheme clusters** (`Intl.Segmenter`), handles `compositionend`, `dir="rtl"` surface, dedicated font. Built behind a language abstraction from Phase 2 even though Urdu ships in Phase 8. |
| Numpad tests | Need `event.code` (`Numpad7`) — detectable; laptops without a numpad get a notice. |
| Keystroke-log storage growth | Compressed bytea in a separate table; keep full logs 90 days (or for PBs/flagged/ranked forever), aggregates forever. |
| Scope size (≈60 features) | Strict phase gates above; variants are config on one engine, not separate code paths. |
| AI coach cost/latency | Rule-based insights first (Phase 4); LLM only summarizes pre-computed stats, cached per data hash, rate-limited, server-side key. |
| Auth/cookies across web (:3000) and api (:4000) | Proxy `/api` and `/socket.io` through Next.js rewrites in dev and same-site domain in prod, so cookies are first-party `SameSite=Lax`; CSRF protection on state-changing REST via double-submit token. |
| Leaderboard query cost | Indexed `(seasonId, rating)` + short cache; Redis ZSET at scale. |

---

## 9. Decisions I need from you before Phase 1

1. **Monorepo with npm workspaces** in `D:\Claude` (apps/web, apps/server, packages/shared) — OK?
2. **Local dev on native PostgreSQL 17 + Memurai**, Docker files provided but not required — OK? (I'll need a Postgres user/password/DB name you're happy for me to create, or one you give me.)
3. **OAuth (Google/GitHub)** in Phase 3 as the design shows, or email/password only at first?
4. **AI coach provider** for Phase 10 (Claude API is my default) — can be deferred.
5. Treat the **design-only extras** in §2.4 (seasons/tiers, XP, rivals, chat, replay, best-of-N) as in scope?

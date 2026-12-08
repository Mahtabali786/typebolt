# TypingLab — Database design

PostgreSQL 17 through Prisma 7. The schema is split by domain under
[`apps/server/prisma/schema/`](../apps/server/prisma/schema/):

| File | Domain |
|---|---|
| `schema.prisma` | generator, datasource |
| `identity.prisma` | users, profile, settings, preferences, auth sessions/tokens |
| `content.prisma` | languages, word sets, passages |
| `typing.prisma` | tests, attempts, results, errors, key performance, goals, records |
| `learning.prisma` | courses, lessons, exercises, challenges |
| `competition.prisma` | competitions, participants, results, invitations, matchmaking, seasons, ratings, tournaments |
| `social.prisma` | friendships, achievements, leaderboard snapshots |
| `moderation.prisma` | admin audit log, reported content |

---

## 1. Global conventions

| Decision | Rationale |
|---|---|
| **Primary keys:** UUID v7 (`@default(uuid(7)) @db.Uuid`) | IDs can be exposed in URLs without leaking row counts. v7 is time-ordered, so B-tree inserts stay append-mostly like a serial key. Natural keys are used where they are stable and meaningful: `Language.code` (`"en"`), and composite keys on pure join/aggregate tables. |
| **Timestamps:** `@db.Timestamptz(3)` everywhere | Postgres stores `timestamptz` as an absolute UTC instant. A misconfigured session time zone can't shift stored values, which can happen with plain `timestamp`. Millisecond precision matches JS `Date`. |
| **Calendar days:** `@db.Date` | Used only where the concept is a day (`DailyChallenge.startsOn`, `KeyPerformance.day`). Days are UTC days; user-facing "today" is derived from `UserPreferences.timeZone`. |
| **Naming:** models `PascalCase`, tables/columns `snake_case` via `@@map` / `@map` | Idiomatic in both worlds, and raw SQL stays readable. |
| **Enums** for closed sets that code branches on; **`String` codes** for open sets | Enums give DB-level validation. Open-ended sets (achievement codes, integrity flag codes, audit actions) would otherwise need a migration for each new value. |
| **JSON (`jsonb`)** only for opaque, schema-versioned payloads that are never filtered on | Examples: chart samples, generator configs, achievement criteria. Anything queried gets a real column. |
| **CHECK constraints** (in the migration SQL, since Prisma can't express them) | Range and shape invariants the app must never violate, such as accuracy 0–100 and canonical friend-pair ordering. They are listed in §13. |
| **Emails/usernames** stored lower-cased, enforced in the service layer + `UNIQUE` | Avoids the `citext` extension. Display casing lives in `UserProfile.displayName`. |

### Delete behaviour policy

| Relationship kind | `onDelete` | Why |
|---|---|---|
| User → their private data (profile, settings, sessions, attempts, goals…) | **Cascade** | GDPR-style erasure must be one `DELETE FROM users`. |
| User → content they authored or administrative trails (passages, audit log, reports, competition host) | **SetNull** | The content or trail outlives the author. |
| Reference data (Language, WordSet, Passage, Exercise, Season) ← historical rows | **Restrict** | You must not be able to delete a word set that past tests were generated from. Deactivate it with `isActive = false` instead. |
| Parent → owned child (Course → Lesson, Competition → Participant, Attempt → Result) | **Cascade** | The child has no meaning without its parent. |

The normal "delete account" flow **anonymises** the user: `status = DELETED`, email and username scrubbed, profile wiped, sessions and OAuth links deleted. Other players' race standings stay intact that way. A hard `DELETE` remains available for erasure requests, and the cascade rules above make it complete.

---

## 2. ERD

```mermaid
erDiagram
  User ||--|| UserProfile : has
  User ||--|| UserSettings : has
  User ||--|| UserPreferences : has
  User ||--o{ AuthAccount : "signs in with"
  User ||--o{ AuthSession : "refresh tokens"
  User ||--o{ VerificationToken : ""

  Language ||--o{ WordSet : ""
  Language ||--o{ TypingPassage : ""
  Language ||--o{ TypingTest : ""

  TypingTest }o--o| WordSet : "generated from"
  TypingTest }o--o| TypingPassage : "uses"
  TypingTest ||--o{ TypingAttempt : "typed in"
  User ||--o{ TypingAttempt : makes
  TypingAttempt ||--o| TypingResult : "scored as"
  TypingAttempt ||--o| AttemptReplay : "keystroke log"
  TypingAttempt ||--o{ TypingError : "word mistakes"
  User ||--o{ KeyPerformance : "daily key/bigram stats"
  User ||--o{ TypingGoal : sets
  User ||--o{ PersonalRecord : holds
  PersonalRecord }o--|| TypingResult : "best result"

  Course ||--o{ Lesson : contains
  Lesson ||--o{ PracticeExercise : "made of"
  User ||--o{ LessonProgress : ""
  Lesson ||--o{ LessonProgress : ""
  PracticeExercise ||--o{ ExerciseAttempt : ""
  TypingAttempt ||--o| ExerciseAttempt : "context"
  DailyChallenge ||--o{ ChallengeAttempt : ""
  TypingAttempt ||--o| ChallengeAttempt : "context"

  Season ||--o{ CompetitionRating : ""
  User ||--o{ CompetitionRating : ""
  Competition ||--o{ CompetitionParticipant : ""
  User ||--o{ CompetitionParticipant : ""
  CompetitionParticipant ||--o{ CompetitionResult : "per round"
  TypingAttempt ||--o| CompetitionResult : "context"
  Competition ||--o{ CompetitionInvitation : ""
  User ||--o{ MatchmakingRecord : ""
  Tournament ||--o{ Competition : "matches"
  Tournament ||--o{ TournamentParticipant : ""

  User ||--o{ Friendship : ""
  Achievement ||--o{ UserAchievement : ""
  User ||--o{ UserAchievement : ""
  LeaderboardSnapshot ||--o{ LeaderboardEntry : ""

  User ||--o{ AdminAuditLog : "acts"
  User ||--o{ ReportedContent : "reports"
  User ||--o{ ReportedContent : "is reported"
```

### The central idea: test → attempt → result

Everything a user types, whether a solo test, a practice drill, a lesson exercise, a daily challenge or a race round, follows the same three steps:

1. **`TypingTest`**: the exact text the server issued, plus its configuration (mode, duration, language, options). A race round has one test shared by all racers.
2. **`TypingAttempt`**: one user's run at a test. It is created when the server issues the test (`IN_PROGRESS`, with an `expiresAt` that stops old runs being replayed) and becomes `COMPLETED` / `ABANDONED` / `INVALIDATED`.
3. **`TypingResult`**: the server-recomputed score, 1:1 with a completed attempt.

The context is recorded on the attempt (`context` enum). Context-specific data hangs off the attempt in small 1:1 tables: `ExerciseAttempt`, `ChallengeAttempt`, `CompetitionResult`. As a result, analytics, personal records, history, streaks and anti-cheat all read **one** fact table regardless of where the typing happened.

---

## 3. Identity & authentication (`identity.prisma`)

**Auth design** (from ARCHITECTURE.md): short-lived stateless JWT access token, plus a long-lived **rotating refresh token** in an HTTP-only cookie. Only refresh tokens touch the DB.

| Model | Purpose & key decisions |
|---|---|
| **User** | Identity and authorisation only: `email`, `username` (the `@handle`), `passwordHash` (null for OAuth-only accounts), `role`, `status`, `emailVerifiedAt`, `lastActiveAt`. It is kept narrow because every authenticated request loads it. `deletedAt` marks anonymisation. |
| **UserProfile** (1:1, PK = `userId`) | Public-facing data: `displayName`, `bio`, `avatarUrl`, `countryCode` (country leaderboards), `visibility`, `xp`. It is separated because it is public and changes independently. `xp` is a stored counter (see §9). Level is *derived* from xp, not stored. |
| **UserSettings** (1:1) | Typing behaviour from the Settings → Typing screen: default mode/duration, quick restart, stop-on-error, caret style, keyboard layout, Grid Board mode, sound, default language: typed columns with DB defaults. The typing test's look (`display`: theme, font, text size and layout, motion, live stats) is one JSON document, always read through the shared `typingDisplaySchema`, which fills in a default for any missing or invalid field; changes are merged in SQL (`display || patch`). |
| **UserPreferences** (1:1) | Everything that isn't typing: theme, locale, **timeZone** (used for streaks and daily goals), notification and privacy toggles (`showOnLeaderboards`, `allowFriendRequests`). |
| **AuthAccount** | OAuth identities: `(provider, providerAccountId)` is unique. **Provider access tokens are not stored.** We only need identity, so there is nothing sensitive to leak. |
| **AuthSession** | One row per refresh token: `tokenHash` (SHA-256; the raw token is never stored), `familyId` (all rotations descending from one sign-in), `replacedById`, `expiresAt`, `revokedAt`, `userAgent`, `ipAddress`. If an already-rotated token is reused, the whole family is revoked (theft detection). |
| **VerificationToken** | Email verification and password reset: `tokenHash`, `purpose`, `expiresAt`, `consumedAt` (single use). |

Indexes and constraints:
- `users.email` UNIQUE, `users.username` UNIQUE: sign-in lookup and username-availability check (the sign-up screen).
- `auth_accounts (provider, provider_account_id)` UNIQUE: the OAuth callback lookup, and one provider account can't link to two users. `(user_id)` index: "linked accounts" in settings and cascades.
- `auth_sessions.token_hash` UNIQUE: the refresh lookup. `(user_id)`: "sign out everywhere". `(family_id)`: revoke a family on reuse. `(expires_at)`: the cleanup job.
- `verification_tokens.token_hash` UNIQUE: lookup. `(user_id, purpose)`: invalidate earlier tokens of the same purpose.

**Retention:** expired or revoked sessions are deleted after 30 days (IP addresses go with them). Consumed or expired verification tokens are deleted after 7 days.

---

## 4. Content (`content.prisma`)

| Model | Purpose & key decisions |
|---|---|
| **Language** (PK = ISO code) | `en`, `ur`, later `ps`. Holds `direction` (LTR/RTL, needed for Urdu) and `isActive`. The natural key keeps FKs readable and never changes. |
| **WordSet** | Named word lists ("English 200", "English difficult", "Urdu 1k") as a Postgres `text[]`. Tests copy their generated text, so editing a set never rewrites history. Deactivate with `isActive` rather than delete (**Restrict** from tests). |
| **TypingPassage** | Quotes, paragraphs, code snippets, transcription and data-entry texts: `kind`, `content`, `attribution`, `codeLanguage` (for code), `difficulty`. `slug` (nullable, UNIQUE) is a stable reference for seeded passages. `createdById` is SetNull. Restrict from tests, exercises and exams that use it. |

Indexes: `word_sets.slug` UNIQUE (stable reference from code and settings). `word_sets (language_code, is_active)` and `typing_passages (language_code, kind, is_active)` support "pick a random active passage of kind X in language Y", which runs on every quote/code test.

---

## 5. Typing (`typing.prisma`)

| Model | Purpose & key decisions |
|---|---|
| **TypingTest** | An issued text plus its configuration. `mode` (TIME/WORDS/QUOTE/CODE/CUSTOM), `variant` (STANDARD, REVERSE, MEMORY, BLIND, NO_BACKSPACE, ALTERNATING_HANDS, …), `durationSeconds` *or* `wordCount` (CHECK-enforced by mode), `punctuation`, `numbers`, `seed` (31-bit, fits a Postgres `INT`; `MAX_SEED` in `@typinglab/shared`), `content`. **`content` is stored** even though seeded tests could be regenerated: re-scoring, replay and moderation must not depend on a word list staying unchanged. **`configKey`** (e.g. `time:30:en:standard:p0:n0`) is a deterministic canonical string of the comparable configuration. It is stored and indexed because "best by mode", personal records and per-mode leaderboards group by it, and it can't be indexed if computed at query time. **`setup`** (JSON) is the full test setup from the client, so the server can rebuild the exact text from setup + seed and label results. A test is deleted with its last attempt (trigger `delete_orphaned_typing_test`), so custom text never outlives the attempts that used it. |
| **TypingAttempt** | One user's run: `context`, `status`, `startedAt`, `expiresAt`, `completedAt`, and integrity fields (`integrityStatus`, `integrityFlags text[]` of heuristic codes like `UNIFORM_INTERVALS` or `PASTE_DETECTED`). The admin moderation queue reads from these. |
| **TypingResult** (1:1, PK = `attemptId`) | The server-computed score: `wpm`, `rawWpm`, `accuracy`, `consistency`, `correctChars`, `incorrectChars`, `extraChars`, `missedChars`, `durationMs`, `sharedAt` (set while the result has a public card), plus two JSON payloads used **only** to render that result: `speedSamples` (per-second wpm/raw/errors for the chart) and `keyStats` (per-key presses/errors/latency for "keys costing you most"). It is separate from the attempt because an attempt exists before it has a result, and the attempt row stays narrow for history scans. |
| **AttemptReplay** (1:1) | The compressed keystroke log (`bytea`) with a `formatVersion`. It is separate because it is by far the largest data and has its own retention (`retainUntil`, see §10). |
| **TypingError** | Word-level mistakes: `wordIndex`, `expectedWord`, `typedWord`. Powers "common word errors". Character-level detail is in the replay, and per-key totals are in KeyPerformance, so it isn't duplicated here. |
| **KeyPerformance** | **Aggregated** per user × UTC day × language × `mode` × `kind` (KEY or BIGRAM) × `sequence`: `presses`, `errors`, `totalLatencyMs`. Upserted on each submitted result in one `unnest` statement. `mode` lets the heatmap filter by test mode. It powers the heatmap, slowest keys, most-mistyped keys, common letter combinations and weak-key drills. |
| **TypingGoal** | `type` (DAILY_MINUTES, TARGET_WPM, TARGET_ACCURACY, TESTS_PER_DAY), `targetValue`, `period`, `status`, `achievedAt`. Progress is **computed** from attempts in the user's time zone, not stored. |
| **PersonalRecord** | `(userId, configKey)` → the best `TypingResult`. A deliberate cache (§9). |

### Per attempt vs aggregated (requirement 9)

| Data | Granularity | Why |
|---|---|---|
| Score, chars, duration | per attempt (TypingResult) | It is the historical fact; everything else derives from it. |
| Speed curve, per-key stats of that run | per attempt, JSON on the result | Only ever displayed for that one result, never queried across attempts. |
| Keystroke log | per attempt, separate table, time-limited | Needed for re-scoring, replay and moderation. Too big to keep forever for every run. |
| Word mistakes | per attempt rows | Small (a handful per attempt). Grouped across a user's recent attempts. |
| Key and bigram latency/errors | **daily aggregate per user** | Per-attempt rows would be about 30 keys + 100 bigrams for every test, which means millions of rows quickly. Every consumer asks about windows (30/90 days), so daily buckets give the same answers at a fraction of the size, and they survive replay purging. |
| Streaks, daily-goal minutes, averages | **not stored** | They come from an indexed range scan over attempts. Storing them would create update anomalies when a result is invalidated. |

Indexes and constraints:
- `typing_tests (config_key)`: per-mode leaderboards and personal-record recomputation.
- `typing_attempts (user_id, started_at DESC)`: the history table and dashboard "recent tests" (the most frequent query in the app).
- `typing_attempts (user_id, status, completed_at)`: analytics time series, streaks and daily-goal minutes (completed attempts in a time range).
- `typing_attempts (integrity_status, completed_at)`: the moderation queue (FLAGGED, newest first).
- `typing_attempts (status, expires_at)`: the job that marks stale IN_PROGRESS attempts ABANDONED.
- `typing_attempts (context, integrity_status, status, completed_at)`: the speed leaderboards (verified, completed tests in a period). See [RANKINGS.md](RANKINGS.md).
- `typing_attempts (test_id)`: FK index. "Everyone who typed this race text."
- `typing_attempts (id, user_id)` UNIQUE: lets child tables use a **composite foreign key** `(attempt_id, user_id)`, so a denormalised `user_id` (on ChallengeAttempt) can never disagree with the attempt's owner.
- `typing_errors (attempt_id)`: FK index and the per-attempt lookup.
- `key_performance` PK `(user_id, day, language_code, mode, kind, sequence)`: the upsert target. Range queries "user U, last 30 days" use its prefix.
- `typing_goals (user_id, status)`: active goals on the dashboard.
- `personal_records (user_id, config_key)` UNIQUE: one record per user per configuration, and the profile's personal-bests query. `result_id` UNIQUE: one result can't be the record for two configurations.
- CHECKs: accuracy and consistency 0–100; wpm, chars and duration ≥ 0; TIME tests have `duration_seconds`, WORDS tests have `word_count`; `completed_at ≥ started_at`.

---

## 6. Learning (`learning.prisma`)

| Model | Purpose & key decisions |
|---|---|
| **Course** | The categories/tracks: Touch typing, Speed building, Punctuation & numbers, Typing code, Data entry, Transcription, Job exams, Numpad, Long-form, Multilingual. Has `category`, `level`, `language`, `position`, `isPublished`. |
| **Lesson** | Belongs to a course. `unit` + `position` produce "Unit 3 · lesson 3.4" without a separate Unit table. `kind` is LESSON, CHECKPOINT or EXAM. Other fields: `instructions` (plain teaching text) and `tips`, `newKeys`, `focusKeys`, `targetWpm`, `targetAccuracy`, `timeLimitSeconds`. |
| **PracticeExercise** | A *template* for generating a typing test: `type` (WEAK_KEYS, MISTAKE_PATTERNS, KEY_DRILL, WORDS, PASSAGE, STAMINA, NUMPAD, CODE, and the practice modes PUNCTUATION, NUMBERS, CAPITALIZATION, SPEED, ACCURACY, COORDINATION, DAILY) + `config` JSON for the generator. It optionally belongs to a lesson (lessons are made of exercises) and optionally references a passage. Personalised drills (weak keys) are **not** stored as exercises per user. One template generates per-user text into `TypingTest.content`, so the table doesn't grow with users. |
| **ExerciseAttempt** (1:1 with attempt) | Links an attempt to its exercise. Records the `focusKeys` actually drilled (the adaptive choice at that moment), the `difficultyLevel`, and the `targetWpm` / `targetAccuracy` set when the drill was generated. `passed` is null until submission, then frozen: judged against the targets as they were, never recomputed. Personalised drills use one built-in exercise row per mode and language (slug `practice-<mode>-<language>`), created on first use. |
| **CoachReport** | One piece of coaching advice: `source` (AI or RULES), `provider`/`model`, `summaryHash`, the `summary` it was built from (aggregates only, see PRACTICE.md §5) and the `advice`, plus token counts. Counting AI rows per user over 24 hours enforces the daily allowance, and the hash avoids calling a provider again for unchanged data. Indexed `(user_id, created_at DESC)`; cascades with the user. |
| **ExamTemplate** | A configurable examination ([ACADEMY.md](ACADEMY.md) §2): `durationSeconds`, a fixed `passageId` **or** a random `passageKind`, criteria (`minWpm` + `speedBasis` NET/GROSS, `minAccuracy`, `maxErrors` + `errorMode` UNCORRECTED/KEYSTROKES, `requireCompletion`), rules (`allowBackspace`, `showLiveStats`, `maxAttemptsPerDay`), `isPublished`, `position`. |
| **ExamAttempt** (1:1 with attempt, PK `attemptId`) | One sitting: `templateId` (Restrict), `criteria` copied from the template when issued, then `passed` and per-criterion `checks` frozen at submission. Editing a template never changes an earlier verdict. Cascades with the attempt. |
| **LessonProgress** | `(userId, lessonId)` status, `bestResultId`, `completedAt`. It is stored rather than derived because unlocking the next lesson checks it on every Academy page view. |
| **DailyChallenge** | `period` (DAILY/WEEKLY) + `startsOn` date, `testConfig`, `criteria` (e.g. `{minWpm, minAccuracy}`), `xpReward`, optional passage. Covers both daily and the design's weekly challenges. |
| **ChallengeAttempt** (1:1 with attempt, PK `(attemptId, userId)`) | `challengeId`, `userId`, `passed` (null until submitted: the row is created when the challenge test is issued), `rewarded` (the one passing attempt that paid the XP; a partial unique index on `(challenge_id, user_id) WHERE rewarded` and a CHECK that it passed enforce this). The PK is composite because Prisma requires the side of a 1:1 relation that holds the FK to be unique; `attemptId` alone is still effectively unique because the composite FK pins `userId` to the attempt's owner. `passed` is stored because it is judged against the criteria *at submission time*; editing a challenge later must not rewrite history. |

Indexes and constraints:
- `courses.slug` UNIQUE. `courses (language_code, is_published, position)` for the Academy catalogue ordering.
- `lessons (course_id, slug)` UNIQUE for URLs. `lessons (course_id, unit, position)` UNIQUE for deterministic ordering with no ties, and it serves the course outline query.
- `practice_exercises.slug` UNIQUE (nullable; built-in exercises are referenced by slug). `(lesson_id, position)` for a lesson's ordered exercises. `(type, language_code, is_active)` for the practice picker.
- `exercise_attempts (exercise_id)`: completion stats per exercise.
- `coach_reports (user_id, created_at DESC)`: the latest report and the daily AI count.
- `exam_templates.slug` UNIQUE; `(is_published, position)` for the exam catalogue; `(language_code)`, `(passage_id)`. `exam_attempts (template_id)`: the daily attempt count and sittings per exam.
- `lesson_progress (user_id, lesson_id)` UNIQUE: the upsert target and the per-user course outline.
- `daily_challenges (period, starts_on)` UNIQUE: exactly one challenge per day/week.
- `challenge_attempts (challenge_id, user_id)`: "has this user done today's challenge?" on every dashboard load. `(user_id, created_at)` for challenge history. The composite FK `(attempt_id, user_id)` → `typing_attempts (id, user_id)` guarantees `user_id` matches.

---

## 7. Competition (`competition.prisma`)

### Permanent records vs live state

| **Ephemeral** (never written to the database) | Lives in **PostgreSQL** (permanent) |
|---|---|
| Matchmaking, seat ready flags, countdown, per-keystroke race progress, room chat, reconnection grace timers | The competition itself, who took part, per-round placement, rating changes, invitations, matchmaking outcomes |

The ephemeral state is held in the API process's memory for now (one instance). It moves to Redis when the API runs on several instances ([MULTIPLAYER.md §6](MULTIPLAYER.md#6-room-state-in-memory-now-redis-when-there-is-more-than-one-instance)).

A `Competition` row is written when a room is created or a match is made (status `LOBBY`), so the room code and invitations have something durable to reference. It is updated to `IN_PROGRESS` and `COMPLETED` at lifecycle boundaries, never per keystroke ([MULTIPLAYER.md §7](MULTIPLAYER.md#7-what-is-stored)). If the live state is lost mid-race (a restart), the race is cancelled at the next boot, but no completed history is lost.

| Model | Purpose & key decisions |
|---|---|
| **Season** | `number` UNIQUE, `startsAt`, `endsAt` ("Season 4"). |
| **CompetitionRating** | A user's Glicko-2 state per season: `rating`, `deviation`, `volatility`, `gamesPlayed`, `peakRating`. The tier (Gold II) is derived from rating, not stored. |
| **Competition** | One race or match: `type` (RANKED, QUICK, PRIVATE, TOURNAMENT), `status`, `visibility` (LINK/FRIENDS/PUBLIC), `name` ("Friday sprint"), `roomCode`, `hostId` (SetNull), `languageCode`, `roundCount` (best-of-N), `settings` JSON, `seasonId` (required for RANKED, CHECK-enforced), optional `tournamentId` + `tournamentRound`. **`roomCode` is UNIQUE but nullable** and is set to NULL when the competition ends. Short codes like `K7QX` can be reused without a partial index, and Postgres allows many NULLs in a unique column. |
| **CompetitionParticipant** | `(competitionId, userId)` membership: `status` (JOINED/FINISHED/DNF/LEFT), `joinedAt`, `leftAt`, `finalPlace`, and for ranked matches `ratingBefore` / `ratingAfter`. Rating history and rivals come from these rows, with no separate history table. |
| **CompetitionResult** | One row per participant per round: `round`, `place`, `status`, `finishedAt`, and `attemptId` (UNIQUE, nullable) pointing to the TypingAttempt that holds the WPM and accuracy. It is null for a DNF without typing, and SetNull if the attempt is purged, so the placement survives. The per-round text is that attempt's TypingTest. |
| **CompetitionInvitation** | Direct invites to a user: `inviterId`, `inviteeId`, `status`, `expiresAt`. Link invites need no rows (the room code is the invitation). |
| **MatchmakingRecord** | A durable log of each queue entry: `queuedAt`, `resolvedAt`, `outcome` (MATCHED/CANCELLED/TIMED_OUT), `ratingAtQueue`, `competitionId`. Used for wait-time metrics (the admin "median wait") and range tuning. The live queue itself is in Redis. |
| **Tournament / TournamentParticipant** | Extensible stubs: `format`, `status`, schedule, `maxParticipants`, `settings`. Participants have `seed`, `status` and `finalRank`. Matches are ordinary Competitions with `tournamentId`. |

Indexes and constraints:
- `competitions.room_code` UNIQUE: join-by-code lookup.
- `competitions (status, visibility, created_at)`: the public lobby list (open public rooms, newest first).
- `competitions (status, ended_at)`: the multiplayer leaderboards (completed races in a period).
- `competitions (season_id, ended_at)`: season statistics. `(tournament_id, tournament_round)`: the bracket view.
- `competition_participants (competition_id, user_id)` UNIQUE: no double-joining, and the standings query. `(user_id, joined_at DESC)`: competition history on the profile and rivals.
- `competition_results (participant_id, round)` UNIQUE: one outcome per round. `attempt_id` UNIQUE: one attempt can't count twice.
- `competition_invitations (competition_id, invitee_id)` UNIQUE: no duplicate invites. `(invitee_id, status)`: "my pending invites".
- `matchmaking_records (user_id, queued_at)` and `(queued_at)` for per-user history and the global wait-time metrics and purge.
- `competition_ratings (user_id, season_id)` UNIQUE: the upsert target. `(season_id, rating DESC)`: the leaderboard and "your rank".
- `tournament_participants (tournament_id, user_id)` UNIQUE. `tournaments.slug` UNIQUE.
- CHECKs: `ended_at ≥ started_at`, `round_count` 1–9, `round` ≥ 1, `place` ≥ 1, ranked ⇒ season present, seasons `ends_at > starts_at`.

---

## 8. Social (`social.prisma`)

| Model | Purpose & key decisions |
|---|---|
| **Friendship** | **One row per pair**, stored canonically with `userLowId < userHighId` (CHECK). `requesterId` must be one of the two (CHECK). `status` is PENDING/ACCEPTED/BLOCKED. Canonical ordering makes `(A,B)` and `(B,A)` duplicates impossible at the DB level, which a plain unique on `(requester, addressee)` can't guarantee. The composite PK is the pair. |
| **Achievement** | Catalogue: `code` UNIQUE (referenced by evaluation code), `name`, `description`, `category`, `criteria` JSON, `xpReward`, `target` (for progress such as "Podium ×5"), `isSecret`, `isActive` (retired achievements stop progressing), `sortOrder`. Rules come from code; the other fields are staff-managed ([ADMIN.md](ADMIN.md) §4.5). |
| **PlatformSetting** | `key` PK, `value` JSON (validated by the shared settings schema), `updatedById` (SetNull). Platform switches and the announcement ([ADMIN.md](ADMIN.md) §5). |
| **UserAchievement** | PK `(userId, achievementId)`, `progress`, `unlockedAt` (null = in progress). |
| **LeaderboardSnapshot / LeaderboardEntry** | Frozen rankings at period boundaries (daily, weekly, season end) per `board` (`rating`, `wpm:time:60:en`, …) and `scope` (GLOBAL or a country code). The live leaderboard is computed from ratings and results (Redis later). Snapshots exist so that "Season 4 · week 49" history and rank movement (↑38) can be shown without replaying history. Entries are rows, not JSON, so "my rank last week" is an index lookup. |

Indexes and constraints:
- `friendships` PK `(user_low_id, user_high_id)` plus `(user_high_id, status)`. A user's friends are rows where they are either the low or the high id; the PK prefix covers the first case and this index covers the second.
- `user_achievements (user_id, unlocked_at)`: "recent records" on the profile.
- `leaderboard_snapshots (board, scope, period, period_start)` UNIQUE: one snapshot per board per period, and the "previous snapshot" lookup.
- `leaderboard_entries` PK `(snapshot_id, user_id)` for "my rank". `(snapshot_id, rank)` for paging through a snapshot.

---

## 9. Stored derived values: each one justified (requirement 7)

| Stored value | Could be derived from | Why it is stored |
|---|---|---|
| `TypingTest.configKey` | test columns | Group-by and index key for personal records and per-mode leaderboards. Deterministic and immutable. |
| `PersonalRecord` | max over results per config | Shown on every profile and checked on every submit. Invalidating a result triggers a recompute (cascade delete + recompute in the service). |
| `UserProfile.xp` | sum of rewards across achievements, challenges, … | Rewards come from several sources and some (race wins) have no single source row. A counter updated in the same transaction as the reward is simplest. |
| `CompetitionRating.gamesPlayed` / `peakRating` | participant rows | Read by the rating algorithm (provisional period) on every ranked match. |
| `Competition.ratedAt` | — (a fact, not derivable) | Set once, in the transaction that applies a ranked race's rating changes. The claim `UPDATE … WHERE rated_at IS NULL` makes rating updates exactly-once ([RANKINGS.md](RANKINGS.md) §1). |
| `ReportedContent.subjectUserId` | target (user) or the result's owner | Result and race reports name a user only through other tables (or not at all, for races). Stored so every report about a person can be counted and filtered by index. |
| `LessonProgress` | exercise attempts | Unlock checks on every Academy view. |
| `ChallengeAttempt.passed`, `ExerciseAttempt.passed` | result + criteria | They freeze the verdict under the criteria as they were at submission. |
| `ChallengeAttempt.userId` | `TypingAttempt.userId` | Hot dashboard lookup. Consistency is **enforced by a composite FK**. |

Explicitly **not** stored: level, tier, streaks, daily-goal progress, averages, rank. These are cheap to compute and would go stale on invalidation.

---

## 10. Privacy & retention

| Data | Policy |
|---|---|
| `AttemptReplay` (keystroke timing is behavioural data) | `retainUntil` is set at insert: **90 days** by default; **NULL (forever)** for personal records, ranked races and flagged attempts. A daily job deletes expired rows. |
| `CoachReport` | Holds only the aggregate summary and the advice; deleted with the account. AI providers receive the same summary and nothing else. |
| `AuthSession` (IP, user agent) | Deleted 30 days after expiry or revocation. |
| `VerificationToken` | Deleted 7 days after consumption or expiry. |
| `MatchmakingRecord` | Purged after 180 days (only operational metrics). |
| `AdminAuditLog` | Kept 2 years. `actorId` is SetNull, so the log survives account deletion. |
| Account deletion | Anonymise by default (keeps other players' race standings), or hard-delete with full cascade on erasure requests. |
| Visibility | `UserProfile.visibility` and `UserPreferences.showOnLeaderboards` are enforced in queries, so private users don't appear on public boards or profiles. |
| OAuth | No provider access/refresh tokens are stored. |
| Secrets | Only hashes of refresh, verification and reset tokens. Passwords are hashed with Argon2id (Phase 3). |

---

## 11. Foreign-key indexes

Every FK has an index whose leading columns are the FK columns. That keeps joins fast and stops parent deletes or updates from scanning the child table. There are five **deliberate exceptions**: the `language_code` FKs on `typing_tests`, `competitions`, `practice_exercises`, `daily_challenges` and `user_settings`. They point at a tiny reference table that is never deleted from (Restrict), and they are never filtered on alone. An index would only speed up the impossible "delete a language" case, while costing a write on every insert into hot tables such as `typing_tests`. Language filters that matter are covered by composite indexes (e.g. `typing_passages (language_code, kind, is_active)`).

## 12. Verification

`npm run db:verify` runs [`prisma/checks/constraints.sql`](../apps/server/prisma/checks/constraints.sql) inside a rolled-back transaction. It inserts valid rows, then tries to violate every CHECK, UNIQUE and FK rule above and asserts the right SQLSTATE (23514, 23505 or 23503). It also checks that deleting a user cascades all personal data, while SetNull targets (audit log, hosted competition) and shared rows (the test) survive.

## 13. CHECK constraints added in migration SQL

Prisma has no syntax for CHECK constraints, so they are appended to the migration by hand. Each one protects an invariant the app relies on:

| Constraint | Invariant |
|---|---|
| `typing_tests_mode_shape` | `TIME` ⇒ `duration_seconds` set; `WORDS` ⇒ `word_count` set |
| `typing_tests_positive_sizes` | duration and word count > 0, seed ≥ 0 when present |
| `typing_attempts_completed_after_start` | `completed_at ≥ started_at` |
| `typing_results_ranges` | accuracy and consistency within 0–100; wpm, raw and chars ≥ 0; duration > 0 |
| `key_performance_counts` | `errors ≤ presses`, all counts and latency ≥ 0 |
| `typing_goals_target_positive` | `target_value > 0` |
| `exercise_attempts_targets` | drill target accuracy within 0–100, target wpm ≥ 0, level 1–5 |
| `coach_reports_usage` | token counts ≥ 0; AI reports name their provider |
| `lessons_targets` | target accuracy within 0–100; target wpm, time limit, unit and position positive |
| `exam_templates_passage_source` | exactly one of `passage_id` and `passage_kind` |
| `exam_templates_criteria` | duration 30–3600 s; min wpm ≥ 0; accuracy 0–100; error limit ≥ 0; attempts ≥ 1; at least one criterion or `require_completion` |
| `word_sets_not_empty` | a word set has at least one word |
| `competitions_ranked_has_season` | `RANKED` ⇒ `season_id` set |
| `competitions_round_count` | 1–9 rounds |
| `competitions_ended_after_start` | `ended_at ≥ started_at` |
| `competition_results_round_place` | `round ≥ 1`, `place ≥ 1` |
| `seasons_valid_range` | `ends_at > starts_at` |
| `tournaments_valid_range` | `ends_at > starts_at` when present |
| `friendships_canonical_pair` | `user_low_id < user_high_id` and requester ∈ pair |
| `user_profiles_xp_non_negative` | `xp ≥ 0` |
| `user_profiles_country_code` | two upper-case letters when present |
| `users_username_format` | handle is `^[a-z0-9_]{3,24}$` (migration `identity_constraints`) |
| `users_email_lowercase` | `email = lower(email)`, so `UNIQUE` is effectively case-insensitive |
| `user_profiles_text_lengths` | display name 1–40, bio ≤ 280, location ≤ 80, matching the shared validation constants |
| `user_settings_default_duration` | default test duration 5–3600 s |
| `auth_sessions_expiry_after_creation` / `verification_tokens_expiry_after_creation` | credentials expire after they are issued |

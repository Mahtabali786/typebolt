# TypingLab — REST API

Base path: **`/api/v1`**. The web app calls it same-origin through the Next.js `/api/*` proxy. All request and response shapes are Zod schemas in [`@typinglab/shared`](../packages/shared/src/contracts/).

## Conventions

### Responses

| Case | Status | Body |
|---|---|---|
| Single resource | 200 / 201 | `{ "data": T }` |
| Collection | 200 | `{ "data": T[], "meta": { "pagination": { page, pageSize, totalItems, totalPages } } }` |
| No content | 204 | — |
| Error | 4xx / 5xx | `{ "error": { "code", "message", "details"?, "requestId" } }` |

Every response carries `X-Request-Id`: a caller-supplied id if it is safe (8–64 characters, `[A-Za-z0-9_.:-]`), otherwise a generated UUID. The same id appears in server logs and in error bodies.

### Error codes

| Code | Status | When |
|---|---|---|
| `BAD_REQUEST` | 400 | Malformed JSON or other unparseable input |
| `UNAUTHORIZED` | 401 | No token, or the token is invalid |
| `INVALID_CREDENTIALS` | 401 | Sign-in failed. One message for unknown accounts and wrong passwords |
| `TOKEN_EXPIRED` | 401 | A valid token whose time has passed; the client should refresh |
| `FORBIDDEN` | 403 | Authenticated but the role is not allowed, or the account is suspended |
| `CSRF_INVALID` | 403 | A cookie-authenticated write without a matching `X-CSRF-Token`, or from a disallowed `Origin` |
| `NOT_FOUND` | 404 | Unknown route or resource, including profiles hidden by privacy settings (so their existence isn't disclosed) |
| `CONFLICT` | 409 | Email or username already registered (`details` names the field); email already verified |
| `PAYLOAD_TOO_LARGE` | 413 | Body over `BODY_LIMIT` (avatars: over 1 MB) |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Avatar that is not a real PNG, JPEG or WebP |
| `VALIDATION_FAILED` | 422 | `details` lists **every** invalid field as `{ path: "query.pageSize", message }` |
| `RATE_LIMITED` | 429 | Over `RATE_LIMIT_MAX` per window; standard `RateLimit` / `Retry-After` headers |
| `INTERNAL_ERROR` | 500 | A bug. In production the message is generic and details are only in the logs |

### Query parameters

| Parameter | Format | Notes |
|---|---|---|
| `page`, `pageSize` | integers | Defaults 1 and 20; `pageSize` max 100 |
| `sort` | `field` or `-field` | Per-endpoint whitelist only. The response is ordered by an indexed column plus `id` as a stable tiebreaker |
| enum filters | `status=A,B` or `status=A&status=B` | Unknown values give a 422 |
| `from`, `to` | ISO date or date-time | Inclusive; `from` must not be after `to` |

### Authentication and sessions

**Credentials live only in HTTP-only cookies**; page scripts never see them.

| Cookie (dev name; production adds `__Host-` / `__Secure-`) | Contents | Scope |
|---|---|---|
| `tl_access` | HS256 JWT: `sub`, `role`, `sid` (`ACCESS_TOKEN_TTL_SECONDS`, default 15 min) | Path `/`, HTTP-only |
| `tl_refresh` | Opaque 256-bit token, stored only as a SHA-256 hash (`REFRESH_TOKEN_TTL_DAYS`, default 30) | Path `/api/v1/auth`, HTTP-only |
| `tl_session` | `1`: a marker so the web app's edge proxy can redirect signed-out visitors | Path `/`, HTTP-only |
| `tl_csrf` | Double-submit CSRF token | Path `/`, **readable** by scripts (it is not a credential) |

- **Cookie flags:** `Secure` follows `COOKIE_SECURE` (default on in production). When it is on, the `__Host-` and `__Secure-` prefixes stop subdomains or plain HTTP from planting cookies. `SameSite` is `COOKIE_SAME_SITE` (default `lax`, because the web app reaches the API same-site through its `/api` proxy). `none` is allowed only together with `Secure`.
- **Bearer tokens:** API clients may send `Authorization: Bearer <access token>` instead of cookies. The header wins if both are present.
- **Refresh rotation:** every `POST /auth/refresh` replaces the refresh token. All tokens descending from one sign-in form a *family*. Presenting an already-rotated token means it was copied, so the **whole family is revoked** (theft detection). The only exception is a 10-second grace window that tolerates two tabs refreshing at once. Expired or revoked tokens, and accounts that are suspended or deleted, get 401 and the cookies are cleared.
- **Client behaviour:** the web client retries once after a refresh on any 401 from a non-auth endpoint. When the access cookie expires the browser drops it, so a stale session usually shows up as `UNAUTHORIZED` rather than `TOKEN_EXPIRED`. `GET /auth/session` returns `canRefresh: true` when only the refresh cookie remains, so a page load can restore the session first.
- **Revocation:** sign-out revokes the device's token family. "Sign out everywhere", password reset and password change revoke the others. A change keeps the current device; a reset signs out every device. An access token stays valid until it expires (at most 15 minutes), and the role inside it is refreshed on rotation.
- **Authorisation:** `authenticate` runs on every route and never blocks, so a bad token on a public route is treated as anonymous. Protected routes use `requireAuth` or `handle({ auth: "required" }, …)`. Admin routes use `requireStaff` (which re-reads the role from the database) and `requirePermission(…)` ([ADMIN.md](ADMIN.md)). The user id always comes from the verified token, never from the request, so nobody can edit another account.

**Passwords** are hashed with Argon2id (19 MiB memory, 2 iterations, 1 lane — OWASP's baseline). The rules favour length over composition: 10–128 characters. Login doesn't reveal whether an account exists: unknown accounts are checked against a dummy hash so they take the same time, and failures always return one message. A suspended account is reported only after the correct password has been given.

**Email links** (verification valid 24 hours, password reset 30 minutes) carry a single-use 256-bit token, stored hashed. A new link replaces the outstanding one. Consuming a token is atomic, so two clicks can't both succeed. `POST /auth/password/forgot` returns 202 whether or not the email is registered. In development the mailer prints messages, including their links, to the server log; tests use an in-memory outbox.

**CSRF:** unsafe methods are rejected with 403 `CSRF_INVALID` if the `Origin` header is present but not on the allow-list. If the request carries cookies, `X-CSRF-Token` must also match the `tl_csrf` cookie (compared in constant time). Cookie-less API clients aren't exposed to CSRF and skip the token check.

**Rate limits (auth):**

| Endpoint | Limit |
|---|---|
| Sign-in | 30 per 15 min per IP, **and** 10 per 15 min per account identifier |
| Registration | 10 per hour per IP |
| Forgot password | 10 per hour per IP, **and** 3 per hour per email |
| Reset, verify, refresh, resend, password change, username check | per-IP limits |

Under `NODE_ENV=test` the per-IP limits are multiplied by 100, because all test clients share 127.0.0.1. The per-account limits stay real so their behaviour is still tested.

**Avatars:** `PUT /users/me/avatar` takes the raw image as the body (`Content-Type: image/png|jpeg|webp`, at most 1 MB). The declared type must match the file's real signature, so SVG, HTML and polyglot files are rejected. EXIF/GPS, XMP, IPTC and text metadata are stripped before storage. Files get server-generated names and are served from `GET /avatars/:file` with `nosniff`, `default-src 'none'; sandbox` and a one-year immutable cache. Storage sits behind a `FileStorage` interface: local disk in development (`UPLOAD_DIR`), an object store later.

### Security and limits

- **Security headers:** Helmet is on, `X-Powered-By` is disabled, and `Cross-Origin-Resource-Policy` is `same-site`.
- **CORS:** credentialed, for `CORS_ORIGINS` only. Requests without an `Origin` header (same-origin proxy, curl) aren't CORS requests and pass. Other origins get no CORS headers.
- **Body size:** JSON bodies are limited to `BODY_LIMIT` (default 100 kB).
- **Rate limiting:** `RATE_LIMIT_MAX` requests per `RATE_LIMIT_WINDOW_MS` per client IP, using an in-memory store (Redis once there is more than one instance). Health routes are exempt so probes are never throttled.
- **Timeouts:** request 30 s, headers 15 s, keep-alive 65 s.

## Endpoints (v1)

| Method & path | Auth | Description |
|---|---|---|
| `GET /health` | — | Readiness: version, uptime, database status (`no-store`) |
| `GET /health/live` | — | Liveness, with no dependency checks |
| `GET /auth/session` | optional | `{ authenticated, user, canRefresh }`. A valid token for a missing or suspended user counts as signed out. Also issues the CSRF cookie |
| `GET /auth/username-availability` | — | `?username=`: `{ available, reason: taken\|invalid\|null, message }` |
| `POST /auth/register` | — | `{ email, username, password }` → 201, signed in, verification email sent |
| `POST /auth/login` | — | `{ identifier (email or username), password }` → session cookies |
| `POST /auth/refresh` | refresh cookie | Rotates credentials |
| `POST /auth/logout` | — | Revokes this device's family and clears cookies (204, idempotent) |
| `POST /auth/logout-all` | required | Revokes every session (204) |
| `POST /auth/email/verify` | — | `{ token }` from the email link |
| `POST /auth/email/resend` | required | New verification link (202); 409 if already verified |
| `POST /auth/password/forgot` | — | `{ email }` → always 202 |
| `POST /auth/password/reset` | — | `{ token, password }`: sets the password, signs out everywhere and verifies the email |
| `POST /auth/password/change` | required | `{ currentPassword, newPassword }`: signs out other devices |
| `GET /users/me` | required | The current account (private: includes the email and `hasPassword`) |
| `PATCH /users/me/profile` | required | `displayName`, `bio`, `location`, `countryCode`, `visibility`. Unknown keys rejected; an empty string clears optional text |
| `PUT /users/me/avatar` | required | Raw image body (see Avatars) |
| `DELETE /users/me/avatar` | required | Removes the avatar and its file |
| `GET/PATCH /users/me/settings` | required | Typing and keyboard settings: mode, duration, language, caret, layout, Grid Board, sound, and `display` (theme, font, text, motion, live stats; a PATCH sends only the fields that change and they are merged) |
| `GET/PATCH /users/me/preferences` | required | Theme, locale, time zone (validated IANA name), notification and privacy toggles |
| `GET /avatars/:file` | — | Stored avatar image |
| `GET /users/:username` | optional | Public profile, honouring `PUBLIC` / `FRIENDS` / `PRIVATE` (hidden profiles return 404). Never includes the email |
| `GET /typing/words` | — | Seeded word list (`language`, `count`, `seed`) |
| `GET /typing/attempts` | required | My attempts. Sort: `startedAt`, `wpm`, `accuracy`. Filters: `mode`, `context`, `status`, `from`, `to` |
| `GET /analytics/summary` | required | Tests, average/best wpm, accuracy and typing time over `range=7d\|30d\|90d\|all` |
| `GET /analytics/overview` | required | `range`, optional `mode`: period totals, the previous period for comparison, wpm/week trend (least squares), a day or week timeline (in the user's time zone), character totals and consistency bands |
| `GET /analytics/keys` | required | `range`, `mode`: per-key presses, errors, accuracy and latency from the daily aggregate, plus the weakest and slowest letter pairs, and `impact`: the speed each key cost over the latest measured tests (null when none) |
| `GET /analytics/errors` | required | `range`, `mode`: recent word mistakes classified (substitution, transposition, omission, insertion, capitalisation, mixed), most-swapped letters and weak words |
| `GET /analytics/personal-bests` | required | The best verified result per comparable test setup |
| `GET /analytics/dna` | required | Typing DNA over 90 days: averages, best, strongest/weakest keys, common errors, improvement trend |
| `POST /tests` | required | `{ setup, seed? }` → 201 `{ attemptId, seed, setup, expiresAt }`. Issued on the first keystroke so the server knows the exact text |
| `POST /tests/import` | required | `{ tests: [{ id, setup, seed, finishedAt, events }] }` (≤ 20 tests, 2 MB body): tests a visitor typed before signing up, kept in their browser. Each is re-scored and saved under its own id, so repeating the request adds nothing; one that doesn't replay or looks scripted is left out. Marked `GUEST_IMPORT`: in the player's own history, analytics and key statistics only, never on leaderboards, the public profile, records, streaks, achievements or share cards. At most 20 per account; 403 for guest accounts. → `{ imported }` |
| `POST /tests/:attemptId/submit` | required | `{ events, flags }` (≤ 40,000 events, 2 MB body). The server rebuilds the text from setup + seed, checks appended text against the generator, replays the log and scores it. Integrity heuristics may flag it (flagged results are saved but excluded from records, analytics and key statistics). → `{ result, personalBest, integrity, practice, lesson, exam, challenge, achievements }` (the drill, lesson-exercise, exam and challenge verdicts; each null when it doesn't apply). 409 if already submitted; 422 if the log doesn't match or complete the test, or took no time |
| `POST /tests/:attemptId/share` | required | Makes a verified result public (409 for flagged results) |
| `DELETE /tests/:attemptId/share` | required | Makes it private again |
| `GET /share/results/:attemptId` | — | The public result card: scores, test label, date and public identity only (no email, keystrokes or text). 404 unless shared, verified and the account active |
| `GET /practice/exercises` | — | Stand-alone exercises. Filters: `type`, `difficulty`, `language`. Sort: `title`, `createdAt` |
| `GET /practice/profile` | required | Weaknesses and recommended practice modes from verified results ([PRACTICE.md](PRACTICE.md)) |
| `GET /practice/keys` | required | How each key does in ordinary tests, and in drills. Filter: `language` (default: the latest test's) ([PRACTICE.md](PRACTICE.md) §4) |
| `POST /practice/sessions` | required | `{ mode, language?, keys?, minutes? }` (up to 6 letters; 1–5 minutes) → 201: a generated drill issued as a custom-text test, `{ attemptId, seed, setup, expiresAt, drill: { mode, basedOn, title, description, focusKeys, level, targets } }`. Submit it with `POST /tests/:id/submit`; the response's `practice` field holds the verdict |
| `GET /practice/progress` | required | Drills per mode (sessions, passes, next level) and regular tests before and after the first drill |
| `GET /coach` | required | The current coaching report. Never calls an AI provider |
| `POST /coach/refresh` | required | Asks the AI coach (if configured, data changed, and within the daily allowance; 5/min per client); otherwise or on failure the rules coach answers. `{ advice, source: ai\|rules, summary, ai: { enabled, dailyLimit, remainingToday }, notice }` |
| `GET /courses` | optional | Published courses (`language`, `category`, `level`), with progress when signed in ([ACADEMY.md](ACADEMY.md)) |
| `GET /courses/:slug` | optional | A course and its lessons with lock/progress status |
| `GET /courses/:slug/lessons/:lesson` | optional | Lesson instructions, tips and exercises (targets, rules, best run) |
| `POST /courses/exercises/:exerciseId/start` | required | → 201: the exercise issued as a test. 403 if the lesson is locked. Submit with `POST /tests/:id/submit`; the response's `lesson` field holds the verdict |
| `GET /exams` | — | Published examination templates with their criteria |
| `GET /exams/:slug` | optional | One exam, plus today's attempts and recent sittings when signed in |
| `POST /exams/:slug/start` | required | → 201: a timed sitting with the criteria frozen. 409 when today's attempts are used; 10/min per client |
| `GET /exams/attempts` | required | My recent sittings |
| `GET /challenges/current` | optional | `{ daily, weekly }`: today's daily and this week's weekly challenge (UTC days, weeks start on Monday), each null when none is scheduled. Each has `id, period, startsOn, endsAt, title, description, languageCode, setup, criteria: { minWpm, minAccuracy }, xpReward` and, when signed in, `progress: { attempted, passed }` (null when signed out) |
| `POST /challenges/:id/start` | required | → 201: the challenge's test issued as an attempt, `{ attemptId, seed, setup, expiresAt, challenge: { id, period, title, criteria, xpReward } }`. 409 unless the challenge is running (`startsOn` ≤ now < `startsOn` + 1 day, or + 7 days for weekly). Retakes are allowed. Submit with `POST /tests/:id/submit`; the response's `challenge` field holds `{ challengeId, period, title, criteria, passed, xpAwarded }`. Only verified results pass; the XP reward is paid on the player's first pass only |
| `GET /exams/attempts/:attemptId` | required | The result report: verdict, per-criterion checks and performance (owner only) |
| `GET /races/public` | — | Rooms waiting for players (live, from the race server): code, visibility, host and avatar, players, limit, settings, and `startsInMs`, the time left in the countdown (null while it waits for a second player). Link-only rooms are listed with `code` null and no host |
| `GET /races/live` | — | Right now: signed-in players online; races counting down or running (language, players, elapsed time, and faces for public races); players waiting in public rooms, in total and per language; faces of players in public rooms and races |
| `GET /races/played` | — | Finished races per language and in total: today so far, yesterday, last 7 and last 30 days (UTC days). Cached for a minute |
| `GET /races/history` | required | My finished races, newest first (paginated): place, status, wpm, accuracy, players, winner, rating change |
| `GET /races/results/:id` | required | One race's stored standings. Participants only (404 otherwise) |
| `GET /races/:code` | — | One live race room's state (404 when no room has that code). Races themselves run over Socket.IO: see [MULTIPLAYER.md](MULTIPLAYER.md) |
| `GET /competitions` | — | Public open lobbies (`type`), newest first |
| `GET /competitions/:id` | — | A competition with its participants and placements |
| `GET /matchmaking/history` | required | My matchmaking queue history with wait times |
| `GET /leaderboards/speed` | optional | Best verified net wpm per player. `period` (all, month, week, day), `mode` (time, words), `length` (15/30/60/120 s or 10/25/50/100 words), `language`, `scope` (global, friends: sign-in required), `page`, `pageSize`. → `{ entries, me, total, page, pageSize, from, computedAt }`; `me` is the viewer's own row. See [RANKINGS.md](RANKINGS.md) |
| `GET /leaderboards/races` | optional | Multiplayer board: wins, races, win rate, podiums, average wpm. `period` (default month), `type` (all, RANKED, QUICK, PRIVATE), `language`, `scope` |
| `GET /leaderboards/rating` | optional | Season rating board with tiers (`season` number, default current; 404 for an unknown season), `scope`. Adds `season { number, name, endsAt }` |
| `GET /leaderboards/me` | required | The viewer's rank on the main boards (`[{ board, label, rank, total, value, unit }]`) |
| `GET /achievements` | — | Catalogue (secret achievements hidden) |
| `GET /achievements/me` | required | My progress, plus secret achievements once unlocked |
| `GET /users/:username/overview` | optional | Profile extras: relationship to the viewer, stats (verified results only), season rating and tier, personal bests, unlocked achievements, shared results. Same visibility rules as the profile; 404 when hidden or either user blocked the other |
| `GET /users/:username/races` | optional | That user's competition history (paginated), with rating changes |
| `GET /friends` | required | My friends |
| `GET /friends/requests` | required | Pending requests, `direction` incoming or outgoing |
| `POST /friends/requests` | required | `{ username }` → `{ relationship }`. Accepts their request if they already sent one. 403 when they don't accept requests; 404 for unknown or blocked users; 60/hour per client |
| `POST /friends/requests/:username/accept` | required | Accept an incoming request (204) |
| `DELETE /friends/requests/:username` | required | Decline an incoming request or cancel an outgoing one |
| `DELETE /friends/:username` | required | Remove a friend |
| `GET /blocks`, `POST /blocks` `{ username }`, `DELETE /blocks/:username` | required | Users I blocked; block (replaces any friendship or request); unblock (only the blocker) |
| `POST /reports` | required | `{ username, reason, attemptId?, competitionId?, details? }` → 201. One open report per reporter and target; 10/hour per client |
| `GET /platform` | — | Public platform settings: `{ registrationOpen, matchmakingEnabled, announcement }` |
| `GET /admin/me` | staff | The caller's role, read from the database. Every `/admin` route re-reads the role and status from the database and needs the permission shown here; see [ADMIN.md](ADMIN.md). Responses are `no-store`; writes are limited to 60/min per client |
| `GET /admin/dashboard` | `dashboard.view` | Aggregates only: totals, 30-day and 12-month activity, popular modes, live rooms |
| `GET /admin/audit-logs` | `audit.view` | Audit trail. Filters: `action`, `actorId`, `targetType`, `from`, `to` |
| `GET /admin/users` | `users.view` | Search (`q`: username or display name), `role`, `status`, `sort` (createdAt, username, lastActiveAt). No email addresses |
| `GET /admin/users/:id` | `users.view` | Account detail: status, activity counts, reports against, staff history |
| `POST /admin/users/:id/suspend` | `users.moderate` | `{ reason, confirmUsername }`. Revokes every session. Staff accounts need `users.roles`; never yourself; never the last admin |
| `POST /admin/users/:id/reactivate` | `users.moderate` | `{ reason }` |
| `POST /admin/users/:id/role` | `users.roles` | `{ role, reason, confirmUsername }` |
| `GET /admin/reports` | `reports.view` | `status` (active: the open queue; OPEN, REVIEWING, RESOLVED, DISMISSED, all), `reason`, `targetType`; oldest first |
| `POST /admin/reports/:id/resolve` | `reports.resolve` | `{ status: REVIEWING\|RESOLVED\|DISMISSED, note?, invalidateResult? }`. Invalidating (result reports only) voids the attempt and moves its personal record |
| `GET /admin/competitions/live` | `competitions.view` | Live rooms on this server (usernames only) |
| `GET /admin/competitions` | `competitions.view` | Race history: `status`, `type`, `player`, `from`, `to` |
| `POST /admin/competitions/live/:code/cancel` | `competitions.manage` | `{ reason }`. Players see that a moderator cancelled it |
| `GET /admin/achievements`, `PATCH /admin/achievements/:id` | `achievements.manage` | Catalogue with unlock counts; edit name, description, xpReward, sortOrder, isSecret, isActive (rules are code) |
| `GET, POST /admin/challenges`, `PATCH, DELETE /admin/challenges/:id` | `challenges.manage` | Daily/weekly challenges (`period`, `when`: upcoming, past, all). One per period and date (409); weekly ones start on a Monday; attempted ones can't be deleted or change their test (409) |
| `GET, PATCH /admin/settings` | `settings.manage` | Platform settings; PATCH needs a `reason` and at least one change |
| `GET, POST /admin/content/{word-sets,passages,courses,lessons,exams}` | `content.manage` | Paginated list (`q`, `language`, `courseId`, `kind`) and create. Every write is validated, audited (`content.<resource>.<verb>`) and clears the content cache |
| `GET, PATCH, DELETE /admin/content/{resource}/:id` | `content.manage` | Read, partial update (merged then validated in full), delete (409 while in use) |
| `GET, POST /admin/content/languages`, `PATCH, DELETE …/languages/:code` | `content.manage` | Languages, keyed by ISO code |

## Server layering

```
routes        URL → controller action; router-level middleware (requireRole)
controllers   one handle(spec, fn) per action: no parsing, status codes or envelopes of their own
services      business rules, visibility and permission decisions, DTO mapping (never return raw Prisma rows)
repositories  every Prisma query for a module, including includes, filters and sort mapping
```

- **Repositories** exist where a module touches the database. `health` and `typing/words` call the database service or pure functions directly.
- **`handle(spec, fn)`** (`src/utils/http/handler.ts`) validates `params`, `query` and `body` against the shared schemas, reports all issues together, enforces `auth: "required"`, and writes the result using the response convention: a `Page` becomes a collection, `undefined` becomes a 204, anything else becomes `{ data }`.
- **Validation:** request schemas live once, in `@typinglab/shared`. The web client validates the same response schemas. `src/types/enum-parity.ts` fails compilation if the shared enum values drift from the Prisma enums.

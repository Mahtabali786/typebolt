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
| `TOKEN_EXPIRED` | 401 | A valid token whose time has passed; the client should refresh |
| `FORBIDDEN` | 403 | Authenticated but the role is not allowed |
| `NOT_FOUND` | 404 | Unknown route or resource, including profiles hidden by privacy settings (so their existence isn't disclosed) |
| `CONFLICT` | 409 | Reserved for uniqueness conflicts |
| `PAYLOAD_TOO_LARGE` | 413 | Body over `BODY_LIMIT` |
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

### Authentication

- The access token is a short-lived HS256 JWT (`ACCESS_TOKEN_TTL_SECONDS`, default 15 min). Its claims are `sub` (user id), `role`, and an optional `sid` (session id).
- It is read from the HTTP-only cookie `tl_access` (browsers) or `Authorization: Bearer …` (API clients). The header wins if both are present.
- `authenticate` runs on every route and never blocks. An invalid or expired token on a **public** route is treated as anonymous. Protected routes return 401 `UNAUTHORIZED` or `TOKEN_EXPIRED`.
- Authorisation: `requireAuth`, `requireRole("ADMIN", …)`, or `handle({ auth: "required" }, …)`. The role comes from the token, so a role change takes effect within one token lifetime.
- Sign-up, sign-in, refresh rotation and sign-out arrive in the authentication phase. The refresh-token storage (`AuthSession`) already exists.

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
| `GET /auth/session` | optional | `{ authenticated, user }`. A valid token for a missing or suspended user counts as signed out |
| `GET /users/me` | required | The current account with its profile |
| `GET /users/:username` | optional | Public profile, honouring `PUBLIC` / `FRIENDS` / `PRIVATE` |
| `GET /typing/words` | — | Seeded word list (`language`, `count`, `seed`) |
| `GET /typing/attempts` | required | My attempts. Sort: `startedAt`, `wpm`, `accuracy`. Filters: `mode`, `context`, `status`, `from`, `to` |
| `GET /analytics/summary` | required | Tests, average/best wpm, accuracy and typing time over `range=7d\|30d\|90d\|all` |
| `GET /practice/exercises` | — | Stand-alone exercises. Filters: `type`, `difficulty`, `language`. Sort: `title`, `createdAt` |
| `GET /courses` | — | Published courses with lesson counts (`language`, `category`) |
| `GET /courses/:slug` | — | A course with its published lesson outline |
| `GET /competitions` | — | Public open lobbies (`type`), newest first |
| `GET /competitions/:id` | — | A competition with its participants and placements |
| `GET /matchmaking/history` | required | My matchmaking queue history with wait times |
| `GET /leaderboards/rating` | — | Season rating ladder (`season` number, default current). Excludes opted-out and inactive users |
| `GET /achievements` | — | Catalogue (secret achievements hidden) |
| `GET /achievements/me` | required | My progress, plus secret achievements once unlocked |
| `GET /admin/audit-logs` | ADMIN | Audit trail. Filters: `action`, `actorId`, `targetType`, `from`, `to` |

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

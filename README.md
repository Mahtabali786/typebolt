# TypingLab

Typing tests, adaptive practice, a typing academy and real-time multiplayer races.

Architecture and roadmap: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Database design (ERD, every model, index and constraint): [docs/DATABASE.md](docs/DATABASE.md). REST API conventions and endpoints: [docs/API.md](docs/API.md). Real-time races: [docs/MULTIPLAYER.md](docs/MULTIPLAYER.md). Ratings, leaderboards, achievements and social features: [docs/RANKINGS.md](docs/RANKINGS.md). Admin area and platform management: [docs/ADMIN.md](docs/ADMIN.md). Landing pages and metadata: [docs/SEO.md](docs/SEO.md). Production deployment, operations and known limitations: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

**Current state:** Phases 1–4 are done: the foundation, the database schema, the backend API foundation, and authentication and accounts. That covers sign-up and sign-in with HTTP-only cookie sessions, refresh-token rotation, email verification, password reset, CSRF protection, profiles, avatars, and typing, keyboard and appearance settings. Phase 5 added the core typing engine ([docs/TYPING_ENGINE.md](docs/TYPING_ENGINE.md)). Phase 6 added the full typing test at `/test`, with every mode, word set and challenge ([docs/TEST_MODES.md](docs/TEST_MODES.md)). Phase 7 saves signed-in results (re-scored and integrity-checked on the server), tracks personal bests, adds shareable public result cards at `/r/:id`, and the `/analytics` page: trends, consistency, an interactive keyboard heatmap, weak letter pairs, error patterns and a Typing DNA profile. Phase 8 adds personalised practice at `/practice`: ten drill modes generated from your weaknesses, with levels that adapt to your results and a before/after comparison. It also adds a typing coach that is built in, with an optional AI provider configured on the server ([docs/PRACTICE.md](docs/PRACTICE.md)). Phase 9 adds the Typing Academy at `/academy` (beginner to advanced courses and specialised training in code, data entry, the numeric keypad, long-form, transcription and Urdu, with lessons that unlock in order), the examination simulator at `/exams` (configurable timed exams with pass/fail reports), and admin content management at `/admin/content`. All of this content is stored in the database ([docs/ACADEMY.md](docs/ACADEMY.md)). Phase 10 adds real-time typing races at `/race` over Socket.IO: public quick races and private rooms with invitation links, an explicit competition state machine, a countdown on the server's clock, server-scored results and rankings, reconnection, and persisted results ([docs/MULTIPLAYER.md](docs/MULTIPLAYER.md)). Phase 11 completes online racing: skill-based quick match with a matchmaking queue, live standings (position, progress, wpm, accuracy) computed on the server from validated keystroke streams, anti-cheat checks with their limits documented, exactly-once result storage, restart recovery, and race history and results pages. Phase 12 adds competitive progression: a transparent Elo rating for ranked matches (updated exactly once per race), speed, multiplayer and rating leaderboards at `/leaderboards` with period, mode, language, competition-type and friends filters, achievements at `/achievements`, friends, blocking and reporting at `/friends`, and public profiles at `/u/:username` ([docs/RANKINGS.md](docs/RANKINGS.md)). Phase 13 adds the admin area at `/admin`, separate from the player site: a dashboard (users, activity, tests, races, live rooms, popular modes), user management, the report queue, competition monitoring, content, achievement and daily-challenge management, platform settings and the audit log, with role-based permissions checked on the server against the stored role, audited changes and confirmation for destructive actions ([docs/ADMIN.md](docs/ADMIN.md)). Phase 14 prepares production: indexable landing pages for each kind of test with canonical URLs, a sitemap, robots rules, Open Graph images and structured data ([docs/SEO.md](docs/SEO.md)); a Content-Security-Policy and HSTS, SMTP email, Redis-backed rate limits and readiness checks; Playwright end-to-end tests including two-browser races and reconnection; and Docker images, a production compose stack with automatic TLS and nightly backups ([docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

## Stack

| Layer    | Tech                                                                         |
| -------- | ---------------------------------------------------------------------------- |
| Web      | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, TanStack Query, Zustand |
| Server   | Node.js, Express 5, Socket.IO 4, Zod 4, Prisma 7                             |
| Data     | PostgreSQL 17 (Redis planned for multi-instance races)                       |
| Tooling  | npm workspaces, TypeScript 6 (strict), ESLint 9 (typed), Prettier, Vitest   |

## Repository layout

```
apps/
  web/                     Next.js app
    src/
      app/                 routes, layouts, global styles (design tokens)
      components/          app-wide UI (ui/ = primitives such as Button, SegmentedControl)
      features/<feature>/  api.ts (React Query hooks), components/, hooks/, lib/ (pure logic)
      lib/                 api client (CSRF + transparent refresh), socket client, env, query client
      hooks/               shared hooks (useZodForm: forms validated by the shared schemas)
      proxy.ts             edge redirect of signed-out visitors away from /settings
      providers/           client providers (React Query, theme sync)
      stores/              Zustand stores (client-only state)
  server/                  Express + Socket.IO API
    prisma/                schema/*.prisma (split by domain), migrations/, checks/ (constraint tests), seed.ts
    src/
      config/              validated environment, app info
      modules/<module>/    <module>.routes.ts · .controller.ts · .service.ts · .repository.ts (when it touches the DB)
      middleware/          request id, logging, CORS, rate limit, authenticate/requireAuth/requireRole, 404, errors
      services/            cross-module infrastructure (database client)
      sockets/             Socket.IO server and event handlers
      types/               Express request augmentation, auth types, enum parity check
      utils/               logger, HttpError, http/ (handle(), Page, pagination, filters)
      routes.ts            the /api/v1 router (mounts every module)
      app.ts               builds the Express app (no listen, so tests can mount it)
      server.ts            HTTP + Socket.IO bootstrap, timeouts, graceful shutdown
packages/
  shared/                  Zod schemas, API/socket contracts, constants, word lists, seeded RNG,
                           engine/ (the typing engine: Unicode-aware scoring, timing, replay)
docs/
docker-compose.yml         optional PostgreSQL + Redis
```

Folders are created when they get real code, not in advance. Every server module exists now: `auth`, `users`, `typing`, `analytics`, `practice`, `lessons`, `competitions`, `matchmaking`, `leaderboard`, `achievements`, `admin` and `health`. The planned web feature folders (`auth`, `analytics`, `practice`, `academy`, `multiplayer`, `leaderboard`, `profile`) are added in the phases that build their screens.

### Conventions

- **Contracts live in `@typinglab/shared`.** Every REST payload and Socket.IO event has a Zod schema or type there. The server validates input against it, and the web client validates responses with it (`apiRequest(path, schema)`).
- **Server layering:** routes → controllers → services → repositories (see [docs/API.md](docs/API.md#server-layering)). Each controller action is a single `handle(spec, fn)` call, which validates input, enforces auth and applies the response envelope. Services hold the business rules and map rows to the shared DTO types. Player-facing modules keep their Prisma calls in repositories; modules that are mostly transactional queries (admin, ratings, achievements, content management) query Prisma directly from their services, inside the transactions that need it. Errors are thrown as `HttpError`; request validation failures become `422 VALIDATION_FAILED` listing every invalid field.
- **No business logic in React components.** Components render. Data fetching lives in `features/*/api.ts`, stateful behaviour in hooks, and pure logic in `features/*/lib` (unit tested).
- **Styling uses semantic tokens** (`bg-surface`, `text-fg-muted`, `bg-accent`, …) defined in `apps/web/src/app/globals.css` for light and dark themes. Don't use raw hex values in components.
- ESM everywhere. Server and shared imports use `.js` extensions (NodeNext); the web app uses the `@/` alias.

## Prerequisites

- Node.js ≥ 22.12 (developed on 24, see `.nvmrc`)
- PostgreSQL 17: native install, or `docker compose up -d`

## Getting started

```bash
npm install                        # installs all workspaces and generates the Prisma client
cp apps/server/.env.example apps/server/.env
cp apps/web/.env.example apps/web/.env.local
```

**Database.** With Docker, `docker compose up -d` creates everything. With a native PostgreSQL, create the dev role and database once:

```sql
CREATE ROLE typinglab LOGIN PASSWORD 'typinglab' CREATEDB;  -- CREATEDB lets Prisma create its shadow DB
CREATE DATABASE typinglab OWNER typinglab;
```

Then apply migrations, seed reference data and start everything:

```bash
npm run db:migrate
npm run db:seed      # languages, word sets, season, achievements, academy courses, passages and exams (idempotent)
npm run dev
```

- Web: http://localhost:3000. The home page shows live API, database, realtime and clock-sync status. Create an account at `/signup`; settings live at `/settings`.
- **Emails in development** (verification and password-reset links) are printed to the server log in the `npm run dev` output, not sent.
- API: http://localhost:4000/api/v1/health

## Scripts (run from the repo root)

| Script                | What it does                                                         |
| --------------------- | -------------------------------------------------------------------- |
| `npm run dev`         | Builds shared, then runs shared (watch), server (watch) and web (dev) |
| `npm run build`       | Production build of shared → server → web                            |
| `npm start`           | Runs the built server and web app                                    |
| `npm run typecheck`   | Strict type check of every workspace                                 |
| `npm run lint`        | ESLint (type-aware), zero warnings allowed                           |
| `npm run format`      | Prettier write (`format:check` to verify)                            |
| `npm test`            | Vitest in every workspace                                            |
| `npm run check`       | format:check + lint + typecheck + test (CI gate)                     |
| `npm run test:e2e`    | Playwright end-to-end tests against a production build (ports 3100/4100) |
| `npm run db:migrate`  | `prisma migrate dev`                                                 |
| `npm run db:seed`     | Seed reference data (idempotent)                                     |
| `npm run db:generate` | Regenerate the Prisma client                                         |
| `npm run db:validate` | Validate the schema and check formatting                             |
| `npm run db:verify`   | Run the constraint/cascade checks (rolled back; needs `psql`)        |
| `npm run db:studio`   | Prisma Studio                                                        |

## How the web app talks to the server

- **REST:** the browser calls same-origin `/api/v1/*`. Next.js rewrites `/api/*` to `API_URL` (default `http://localhost:4000`), so auth cookies stay first-party. `apiRequest(path, schema)` unwraps the `{ data }` envelope and throws `ApiError` with the server's error code and request id.
- **Realtime:** Socket.IO connects directly to `NEXT_PUBLIC_SOCKET_URL`, because Next.js rewrites don't proxy WebSockets. The server allows the `CORS_ORIGINS` with credentials. `localhost:3000` and `localhost:4000` are the same *site*, so `SameSite=Lax` cookies are sent.
- **Clock sync:** on connect the client sends five `time:ping` messages and keeps the lowest-latency sample to estimate its offset from server time. Race countdowns will rely on this.

## Environment variables

| App    | Variable                 | Default                  | Purpose                                   |
| ------ | ------------------------ | ------------------------ | ----------------------------------------- |
| server | `DATABASE_URL`           | (required)               | PostgreSQL connection string              |
| server | `PORT` / `HOST`          | `4000` / `0.0.0.0`       | HTTP listen address                       |
| server | `CORS_ORIGINS`           | `http://localhost:3000`  | Comma-separated origins for CORS and Socket.IO |
| server | `TRUST_PROXY`            | `1`                      | Reverse proxies in front of the API (client IP for rate limiting) |
| server | `JWT_ACCESS_SECRET`      | (required, ≥ 32 chars)   | Access-token signing key; `dev-only-…` values are rejected in production |
| server | `ACCESS_TOKEN_TTL_SECONDS` | `900`                  | Access-token lifetime                     |
| server | `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | `60000` / `300` | Per-IP request limit             |
| server | `BODY_LIMIT`             | `100kb`                  | Maximum JSON body size                    |
| server | `APP_URL`                | first `CORS_ORIGINS` entry | Web URL used in email links            |
| server | `REFRESH_TOKEN_TTL_DAYS` | `30`                     | Refresh-token (session) lifetime          |
| server | `COOKIE_SECURE`          | `true` in production     | `Secure` flag + `__Host-`/`__Secure-` cookie prefixes |
| server | `COOKIE_SAME_SITE`       | `lax`                    | `none` requires `COOKIE_SECURE=true`      |
| server | `UPLOAD_DIR`             | `uploads`                | Local avatar storage (git-ignored)        |
| server | `LOG_LEVEL`              | `info`                   | `debug` · `info` · `warn` · `error`       |
| server | `NODE_ENV`               | `development`            | `production` switches to JSON logs        |
| web    | `API_URL`                | `http://localhost:4000`  | Target of the `/api` proxy (server-side)  |
| web    | `NEXT_PUBLIC_SOCKET_URL` | `http://localhost:4000`  | Socket.IO endpoint (browser)              |

The server validates its environment at startup and exits with a list of problems if anything is invalid.

## Notes

- `npm audit` is clean. Root `overrides` pin `ws` and `effect` past advisories in transitive dependencies of `socket.io-client` and the Prisma CLI; `npm ls` reports them as "invalid", which is expected for overrides.
- The server watcher is `node --watch --import tsx`. `tsx watch` hangs on Windows when its output is piped through `concurrently`.

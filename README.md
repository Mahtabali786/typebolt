# TypingLab

Typing tests, adaptive practice, a typing academy and real-time multiplayer races.

Architecture and roadmap: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Database design (ERD, every model, index and constraint): [docs/DATABASE.md](docs/DATABASE.md).
**Current state:** Phase 1 (foundation). The web app, API, database, Socket.IO and shared contracts are connected end to end. Product features start in Phase 2.

## Stack

| Layer    | Tech                                                                         |
| -------- | ---------------------------------------------------------------------------- |
| Web      | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, TanStack Query, Zustand |
| Server   | Node.js, Express 5, Socket.IO 4, Zod 4, Prisma 7                             |
| Data     | PostgreSQL 17, Redis (from Phase 5)                                          |
| Tooling  | npm workspaces, TypeScript 6 (strict), ESLint 9 (typed), Prettier, Vitest   |

## Repository layout

```
apps/
  web/                     Next.js app
    src/
      app/                 routes, layouts, global styles (design tokens)
      components/          app-wide UI (ui/ = primitives such as Button, SegmentedControl)
      features/<feature>/  api.ts (React Query hooks), components/, hooks/, lib/ (pure logic)
      lib/                 api client, socket client, env, query client
      providers/           client providers (React Query, theme sync)
      stores/              Zustand stores (client-only state)
  server/                  Express + Socket.IO API
    prisma/                schema/*.prisma (split by domain), migrations/, checks/ (constraint tests)
    src/
      config/              validated environment, app info
      modules/<module>/    <module>.routes.ts · .controller.ts · .service.ts (+ .repository.ts once it touches the DB)
      middleware/          request logging, 404, error → ApiErrorBody
      services/            cross-module infrastructure (database client)
      sockets/             Socket.IO server and event handlers
      utils/               logger, HttpError
      app.ts               builds the Express app (no listen, so tests can mount it)
      server.ts            HTTP + Socket.IO bootstrap and graceful shutdown
packages/
  shared/                  Zod schemas, API/socket contracts, constants, word lists, seeded RNG
docs/
docker-compose.yml         optional PostgreSQL + Redis
```

Folders are created when they get real code, not in advance. The planned feature folders (`auth`, `analytics`, `practice`, `academy`, `multiplayer`, `leaderboard`, `profile`) and server modules (`auth`, `users`, `analytics`, `practice`, `lessons`, `competitions`, `matchmaking`, `leaderboard`, `achievements`) are added in the phases that build them.

### Conventions

- **Contracts live in `@typinglab/shared`.** Every REST payload and Socket.IO event has a Zod schema or type there. The server validates input against it, and the web client validates responses with it (`apiRequest(path, schema)`).
- **Server layering:** routes map URLs to controllers. Controllers parse input and shape HTTP. Services hold business logic. Repositories (added with the first DB-backed module) are the only place that calls Prisma for a module. Errors are thrown as `HttpError`; Zod errors become `422 VALIDATION_FAILED` automatically.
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

Then apply migrations and start everything:

```bash
npm run db:migrate
npm run dev
```

- Web: http://localhost:3000. The home page shows live API, database, realtime and clock-sync status.
- API: http://localhost:4000/api/health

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
| `npm run db:migrate`  | `prisma migrate dev`                                                 |
| `npm run db:generate` | Regenerate the Prisma client                                         |
| `npm run db:validate` | Validate the schema and check formatting                             |
| `npm run db:verify`   | Run the constraint/cascade checks (rolled back; needs `psql`)        |
| `npm run db:studio`   | Prisma Studio                                                        |

## How the web app talks to the server

- **REST:** the browser calls same-origin `/api/*`. Next.js rewrites it to `API_URL` (default `http://localhost:4000`). Auth cookies stay first-party and no CORS configuration is needed.
- **Realtime:** Socket.IO connects directly to `NEXT_PUBLIC_SOCKET_URL`, because Next.js rewrites don't proxy WebSockets. The server allows `WEB_ORIGIN` with credentials. `localhost:3000` and `localhost:4000` are the same *site*, so `SameSite=Lax` cookies are sent.
- **Clock sync:** on connect the client sends five `time:ping` messages and keeps the lowest-latency sample to estimate its offset from server time. Race countdowns will rely on this.

## Environment variables

| App    | Variable                 | Default                  | Purpose                                   |
| ------ | ------------------------ | ------------------------ | ----------------------------------------- |
| server | `DATABASE_URL`           | (required)               | PostgreSQL connection string              |
| server | `PORT` / `HOST`          | `4000` / `0.0.0.0`       | HTTP listen address                       |
| server | `WEB_ORIGIN`             | `http://localhost:3000`  | Allowed Socket.IO origin                  |
| server | `LOG_LEVEL`              | `info`                   | `debug` · `info` · `warn` · `error`       |
| server | `NODE_ENV`               | `development`            | `production` switches to JSON logs        |
| web    | `API_URL`                | `http://localhost:4000`  | Target of the `/api` proxy (server-side)  |
| web    | `NEXT_PUBLIC_SOCKET_URL` | `http://localhost:4000`  | Socket.IO endpoint (browser)              |

The server validates its environment at startup and exits with a list of problems if anything is invalid.

## Notes

- `npm audit` is clean. Root `overrides` pin `ws` and `effect` past advisories in transitive dependencies of `socket.io-client` and the Prisma CLI; `npm ls` reports them as "invalid", which is expected for overrides.
- The server watcher is `node --watch --import tsx`. `tsx watch` hangs on Windows when its output is piped through `concurrently`.

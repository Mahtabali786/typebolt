# Deploying TypingLab

This guide takes TypingLab from a clean server to production: configuration, the Docker
stack, migrations, Redis, WebSockets, logging, health checks and backups. The last section
lists what is known not to be production-grade yet.

| Piece | Where |
| --- | --- |
| Production stack | `docker-compose.prod.yml`, `deploy/Caddyfile` |
| Images | `apps/server/Dockerfile` (targets `runtime`, `migrate`), `apps/web/Dockerfile` |
| Settings template | `.env.production.example` |
| Backups | `deploy/backup/backup.sh` (the `backup` service) |
| End-to-end tests | `e2e/` (`npm run test:e2e`) |

## 1. Architecture in production

```
            Internet (HTTPS, HTTP/3)
                     │
               ┌─────▼─────┐   TLS certificates (Let's Encrypt), compression, JSON access log
               │   Caddy   │
               └─┬───────┬─┘
  /api/*, /socket.io/*   │ everything else
         ┌───────▼──┐  ┌─▼─────────┐
         │  server  │  │    web    │  Next.js standalone server
         │ API + WS │  └───────────┘
         └─┬──────┬─┘
     ┌─────▼──┐ ┌─▼─────┐
     │postgres│ │ redis │  rate-limit counters
     └────────┘ └───────┘
```

- **One origin.** The site, its API and its WebSockets are all served from `https://DOMAIN`.
  Cookies stay first-party (`SameSite=Lax`, `__Host-` prefixed, `Secure`) and no CORS is
  needed for the browser.
- **WebSockets.** Caddy proxies `/socket.io/*` upgrades to the API container, so any host
  that runs this compose file supports the realtime features. Behind another load balancer,
  allow WebSocket upgrades on `/socket.io/` and set an idle timeout above 65 seconds.
- **Exactly one API container.** Live races, the matchmaking queue and socket presence are
  held in the API process's memory (§7). Scale it vertically, not horizontally.

## 2. Requirements

- A Linux host with Docker Engine 24+ and the Compose plugin; 2 vCPU and 2 GB RAM are
  enough for a start. Builds need about 4 GB of free disk space.
- A domain whose A/AAAA record points at the host, and ports 80 and 443 open.
- An SMTP account for verification and password-reset emails (any provider).

## 3. Configuration

```sh
cp .env.production.example .env.production
```

| Variable | Notes |
| --- | --- |
| `DOMAIN` | Public host name, e.g. `typinglab.example`. Builds the web image's canonical URLs, CSP and socket URL. |
| `ACME_EMAIL` | Certificate-authority contact. |
| `POSTGRES_PASSWORD` | Random, 32+ characters. |
| `JWT_ACCESS_SECRET` | Random, 32+ characters. Values starting with `dev-only-` are refused. |
| `SMTP_URL`, `MAIL_FROM` | e.g. `smtps://user:pass@smtp.example.com:465`. Without them no email is sent. |
| `AI_COACH_PROVIDER`, `ANTHROPIC_API_KEY` | Optional AI coach; `none` keeps the built-in coach. |
| `BACKUP_DIR`, `BACKUP_RETENTION_DAYS` | Where dumps go on the host, and how long they are kept. |

Generate secrets with
`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` (or
`openssl rand -base64 32`). Keep `.env.production` out of version control (it is ignored).

The API refuses to start in production with an unsafe configuration: a development JWT
secret, non-`Secure` cookies, or a non-HTTPS `CORS_ORIGINS`/`APP_URL`. Every other
variable is documented in `apps/server/.env.example` and `apps/web/.env.example`.

### Sign-in providers (Google, GitHub, Microsoft)

The sign-in and sign-up pages show a "Continue with …" button for each provider whose client
ID **and** secret are both set; with none set, only email and password are offered. Each
provider needs an app registered under your own account with it, with this redirect
(callback) address:

| Provider | Redirect URI |
| --- | --- |
| Google | `{APP_URL}/api/v1/auth/oauth/google/callback` |
| GitHub | `{APP_URL}/api/v1/auth/oauth/github/callback` |
| Microsoft | `{APP_URL}/api/v1/auth/oauth/microsoft/callback` |

`{APP_URL}` is `https://{DOMAIN}` in production and `http://localhost:3000` in local
development. Register both addresses where a provider allows several (Google, Microsoft); a
GitHub OAuth app takes one, so make one app for local development and one for production.

**Google** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`)

1. In the Google Cloud Console, create or pick a project.
2. *APIs & Services → OAuth consent screen*: choose *External*, fill in the app name and
   support email, and add the scopes `openid`, `email` and `profile`. Publish the app when
   you go live (in testing, only listed test users can sign in).
3. *APIs & Services → Credentials → Create credentials → OAuth client ID*, type *Web
   application*. Add the redirect URI(s) under *Authorized redirect URIs*.
4. Copy the client ID and client secret.

**GitHub** (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`)

1. *Settings → Developer settings → OAuth Apps → New OAuth App*.
2. Homepage URL: `{APP_URL}`. Authorization callback URL: the GitHub redirect URI above.
3. Register, then *Generate a new client secret*. Copy the client ID and the secret (it is
   shown once).

**Microsoft** (`MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT`)

1. In the Azure portal, *Microsoft Entra ID → App registrations → New registration*.
2. Supported account types: *Accounts in any organizational directory and personal
   Microsoft accounts* (this matches `MICROSOFT_TENANT=common`; use `consumers` for personal
   accounts only, `organizations` for work and school accounts only).
3. Redirect URI: platform *Web*, the Microsoft redirect URI above.
4. The *Application (client) ID* is `MICROSOFT_CLIENT_ID`. Under *Certificates & secrets →
   New client secret*, copy the secret's **Value** (not its ID) into
   `MICROSOFT_CLIENT_SECRET`, and note when it expires.

Put the keys in `.env.production` (production) or `apps/server/.env` (local development)
and restart the API. Treat the secrets like passwords: never commit them. A provider sign-in
whose email matches an existing account is linked to it only when the provider vouches for
(has verified) that email; otherwise the person is asked to sign in with their password, so
an account can't be taken over through a provider login.

## 4. First deployment

```sh
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production ps
```

Start-up order is enforced by health checks: PostgreSQL and Redis become healthy, the
`migrate` job applies migrations and exits, the API starts, then the web app, then Caddy.

Optionally load the starter content (courses, lessons, exams, passages):

```sh
docker compose -f docker-compose.prod.yml --env-file .env.production \
  run --rm migrate npx prisma db seed
```

Then create the first administrator: sign up on the site, and promote that account once
from the database (after that, roles are managed in `/admin/users`):

```sh
docker compose -f docker-compose.prod.yml exec postgres \
  psql -U typinglab -c "UPDATE users SET role = 'ADMIN' WHERE username = 'your-name';"
```

### Redis

`REDIS_URL` is set by the compose file. Rate-limit counters then live in Redis: they are
shared by every API process and survive restarts. Redis holds nothing else, so it runs
without persistence. If Redis becomes unreachable, requests are let through rather than
failing, and `/api/v1/health` reports `"redis": "down"`.

### Frontend and backend images

The web image bakes in `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SOCKET_URL` (both
`https://DOMAIN`) and the API address used by its `/api` rewrite. Changing the domain
means rebuilding it. The API image contains only production dependencies and compiled
JavaScript, and both run as the unprivileged `node` user.

## 5. Updating and the migration strategy

```sh
git pull
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

- **Migrations run before the new API starts**, as the separate `migrate` job
  (`prisma migrate deploy`). It only applies committed migrations from
  `apps/server/prisma/migrations`, in order, and never resets or generates anything. If
  a migration fails, the job exits non-zero and the old API keeps running.
- **Write migrations to be backward compatible** (expand, then contract): add columns as
  nullable or with defaults, backfill, and drop old columns in a later release. The
  previous API version keeps working while the migration runs, which also makes a rollback
  of the application safe.
- **Back up before a risky migration:**
  `docker compose -f docker-compose.prod.yml exec backup sh /usr/local/bin/backup.sh`.
- **Rollback:** check out the previous release and run the same `up -d --build`. A schema
  change can't be undone automatically; restore the pre-migration backup if one must be.
- **Live races** are cancelled when the API restarts (players see a cancellation; nothing is
  half-scored). Deploy at a quiet time, or announce it with the announcement banner in
  `/admin/settings`.

## 6. Health checks, logging and monitoring

| Endpoint | Use |
| --- | --- |
| `GET /api/v1/health/live` | Liveness: the process answers (no dependency checks). |
| `GET /api/v1/health/ready` | Readiness: `503` while the database is unreachable. Used by the API container's health check; point load balancers here. |
| `GET /api/v1/health` | Status for dashboards: always `200`, with `status: ok \| degraded`, the version, uptime and each dependency (`database`, `redis`). |

- **Logs.** The API writes one JSON object per line (`time`, `level`, `message`, request id
  and context). Caddy writes JSON access logs. Docker rotates each container's log (10 MB × 5).
  Ship them with any collector that reads Docker logs (Vector, Fluent Bit, Promtail, a
  cloud agent). Logs never contain passwords, tokens, email bodies or keystroke data.
- **Request ids.** Every API response carries `X-Request-Id`, which is also in the log line
  for that request, so a user's error report can be traced.
- **Crashes.** An uncaught exception is logged (`"Uncaught exception, restarting"`), live
  rooms are cancelled, and the process exits non-zero; Docker restarts it.
- **What to alert on:** `/health/ready` not 200 for more than a minute; `level: "error"`
  log lines; `Redis connection error`; a failing `backup` container; certificate renewal
  errors in Caddy's log; disk usage of the database and backup volumes.
- **Error monitoring.** No third-party error tracker is bundled. Alert on error-level log
  lines, or add one (Sentry or similar) to `utils/logger.ts` and the web app.

## 7. Scaling limits

- **API: one instance.** Race rooms, the matchmaking queue and socket presence live in
  memory, and on start-up the API cancels any race left open in the database. Two API
  processes on one database would cancel each other's live races, and so would a rolling
  or blue-green deploy in which old and new processes overlap. This was seen during load
  testing ([LOAD_TESTING.md](LOAD_TESTING.md) §3), so keep one replica and stop-then-start
  updates. To scale out, move the
  race registry and queue into Redis, add the Socket.IO Redis adapter and sticky sessions,
  and make the start-up clean-up per instance. The code has a seam for this
  (`modules/race/race.registry.ts`).
- **Updates drain races first.** On SIGTERM (what `docker compose stop`/`up` sends) the API
  stops taking new races and searches, cancels rooms that haven't started (with the reason),
  tells every connected player the server is updating, and lets races under way finish for
  up to `SHUTDOWN_DRAIN_MS` (150 s by default) before it exits. Keep the server's
  `stop_grace_period` (170 s) longer than that, or Docker kills it mid-race. Set
  `SHUTDOWN_DRAIN_MS=0` to stop at once.
- **Web: stateless.** It can run as several replicas behind Caddy.
- **Uploads** (avatars) are on a local volume; several hosts would need object storage.

## 8. Backups

The `backup` service runs `deploy/backup/backup.sh` at start-up and then every 24 hours.
It writes a compressed `pg_dump` custom-format file to `BACKUP_DIR`
(`typinglab-YYYYMMDDTHHMMSSZ.dump`) atomically, and deletes dumps older than
`BACKUP_RETENTION_DAYS`.

- **Copy backups off the host** (object storage, another machine). A backup on the same
  disk doesn't survive losing the server. Encrypt them at rest: they contain account data.
- **Avatars** live in the `uploads` volume; back it up with your volume or host snapshots.
  Redis needs no backup.
- **Restore:**

  ```sh
  docker compose -f docker-compose.prod.yml stop server web
  docker compose -f docker-compose.prod.yml exec -T postgres \
    pg_restore -U typinglab -d typinglab --clean --if-exists --no-owner \
    < backups/typinglab-20270101T000000Z.dump
  docker compose -f docker-compose.prod.yml up -d
  ```

- **Test restores regularly.** Restore the latest dump into a scratch database and compare
  row counts. This procedure was exercised during Phase 14 against the development
  database, with matching counts.

## 9. Security checklist

Built in (see [ADMIN.md](ADMIN.md) §1 and [API.md](API.md) for details):

- HTTPS only: HSTS, `upgrade-insecure-requests`, `Secure` + `__Host-` cookies; production
  refuses insecure settings.
- Content-Security-Policy (scripts, connections and frames limited to the site and its
  realtime server), `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy.
- HTTP-only session cookies, rotating refresh tokens, CSRF double-submit tokens, password
  hashing with Argon2id.
- Rate limits on every API route (stricter for sign-in, sign-up, password reset, reports
  and admin writes), and per-socket token buckets on every realtime event.
- Every API and socket payload is validated by a shared Zod schema. Socket handshakes from
  foreign origins are refused.
- Results are scored by the server from the keystroke log. No endpoint lets a player edit a
  stored or race result. Staff can only invalidate one, with an audit entry.
- User text is rendered as text (React escaping); no page renders user HTML.
- Admin routes check the stored role on every request and audit every change.

Operator duties: keep the host and images patched (`docker compose pull` and rebuild),
restrict SSH, keep `.env.production` readable only by the deploy user, and copy backups off
the host.

## 10. Testing before a release

```sh
npm run check        # formatting, lint, types, unit + API + database + socket tests
npm run db:verify    # database constraints and triggers
npm run test:e2e     # Playwright: production build, real API, two-browser races
```

`npm run test:e2e` builds the web app and starts it with the API on ports 3100 and 4100,
against the database in `apps/server/.env`, so it doesn't touch a running dev server. It
covers the landing pages, sitemap, robots and security headers; a visitor's test; sign-up,
sign-out and sign-in; a saved result; the admin area refusing players; a two-player race;
and a player reconnecting mid-race. Its accounts (`e2e_…@example.test`) and their races are
deleted afterwards.

## 11. Known limitations

- **Single API instance** (§7). Live races are lost when it restarts; horizontal scaling
  needs the Redis-backed race registry, which isn't built.
- **The Docker images and compose stack were written but not built or run** in the
  development environment used for Phase 14 (it has no Docker). The application pieces
  they run were tested: the production web build, the API, migrations, Redis and the backup
  script. Do a staging deploy before the first production one.
- **No load testing.** Database indexes were reviewed against the query patterns, but
  behaviour under real concurrency (hundreds of simultaneous races) hasn't been measured.
- **Error monitoring** is log-based; no error-tracking service is integrated.
- **Email** needs an SMTP account. Without one, verification and password-reset emails are
  not sent (sign-up and sign-in still work).
- **Inline scripts are allowed by the CSP** (`'unsafe-inline'`). Statically generated pages
  can't carry per-request nonces. React escaping is the main defence against injected
  script.
- **Avatars on a local volume**: fine for one host, not for several.
- **Anti-cheat is heuristic** ([MULTIPLAYER.md](MULTIPLAYER.md)): it flags robotic or
  impossible input but can't prove a human typed.
- **Development databases written before the Phase 13 time-zone fix** may hold timestamps
  shifted by the server's former offset ([ADMIN.md](ADMIN.md) §6). A fresh production
  database is unaffected.

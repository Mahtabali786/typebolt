# syntax=docker/dockerfile:1.7
# TypingLab API + Socket.IO server. Build from the repository root:
#   docker build -f apps/server/Dockerfile -t typinglab-server .
# Targets: `standalone` (default: migrations, then the server), `runtime` (the server only)
# and `migrate` (applies database migrations).

FROM node:24-alpine AS base
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false

# Every workspace manifest, so `npm ci` can verify the lockfile.
FROM base AS manifests
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

# --- Build: all dependencies, compile shared + server ---------------------------------
FROM manifests AS build
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/server apps/server
RUN npm run build -w @typinglab/shared && npm run build -w @typinglab/server

# --- Migrate: one-off job, `prisma migrate deploy` (needs the Prisma CLI) --------------
FROM build AS migrate
WORKDIR /app/apps/server
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

# --- Runtime: production dependencies and compiled output only --------------------------
FROM manifests AS runtime
ENV NODE_ENV=production
RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --ignore-scripts --workspace @typinglab/server
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/server/dist apps/server/dist
# Local avatar storage; mount a volume here (docker-compose.prod.yml).
RUN mkdir -p /app/apps/server/uploads && chown node:node /app/apps/server/uploads
WORKDIR /app/apps/server
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/api/v1/health/ready >/dev/null || exit 1
CMD ["node", "dist/server.js"]

# --- Standalone (the default target): migrate, then serve -----------------------------
# For hosts with no separate migration step (Render's free plan): every start applies any
# pending migrations and the reference-data seed (languages, word sets, season,
# achievements, academy content; both safe to repeat), then runs the server. docker-compose.prod.yml keeps
# its own `migrate` and `runtime` targets.
FROM build AS standalone
# Pooled connections (Neon's "-pooler" host, PgBouncer) can't hold Prisma's session-level
# migration lock: a lock taken through the pool outlives the run and every later start
# times out waiting for it (P1002). One instance starts at a time on these hosts, and
# applied migrations are recorded in _prisma_migrations, so the lock isn't needed.
ENV NODE_ENV=production PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1
RUN mkdir -p /app/apps/server/uploads && chown node:node /app/apps/server/uploads
WORKDIR /app/apps/server
USER node
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && exec node dist/server.js"]

# syntax=docker/dockerfile:1.7
# TypingLab web app (Next.js standalone server). Build from the repository root:
#   docker build -f apps/web/Dockerfile \
#     --build-arg NEXT_PUBLIC_SITE_URL=https://typinglab.example \
#     --build-arg NEXT_PUBLIC_SOCKET_URL=https://typinglab.example \
#     -t typinglab-web .
# NEXT_PUBLIC_* values are compiled into the browser bundle and the security headers, so
# they are build arguments: rebuild the image to change them.

FROM node:24-alpine AS base
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_SOCKET_URL
# Optional: a Google Analytics 4 measurement id. Empty: no analytics (docs/SEO.md).
ARG NEXT_PUBLIC_GA_ID=""
# The address on the contact page. Empty: the page says one is coming.
ARG NEXT_PUBLIC_CONTACT_EMAIL=""
# Where the Next.js server forwards /api/* (the API container on the compose network).
ARG API_URL=http://server:4000
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_SOCKET_URL=$NEXT_PUBLIC_SOCKET_URL \
    NEXT_PUBLIC_GA_ID=$NEXT_PUBLIC_GA_ID \
    NEXT_PUBLIC_CONTACT_EMAIL=$NEXT_PUBLIC_CONTACT_EMAIL \
    API_URL=$API_URL \
    NEXT_OUTPUT=standalone
RUN test -n "$NEXT_PUBLIC_SITE_URL" && test -n "$NEXT_PUBLIC_SOCKET_URL" \
  && npm run build -w @typinglab/shared && npm run build -w @typinglab/web

FROM base AS runtime
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/robots.txt >/dev/null || exit 1
CMD ["node", "apps/web/server.js"]

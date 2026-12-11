#
# One Dockerfile, five images (pick one with --target):
#   api     the HTTP API
#   worker  outbox relay, page refreshes and photo/video processing (has ffmpeg)
#   web     the public site
#   admin   the admin panel
#   owner   the owner site, where institutions manage their listings
#   tools   migrations and the seed: `docker compose run --rm tools pnpm db:deploy`
#
# The web image prerenders pages from the API, so build it while the API is
# running (deploy/deploy.sh does this in the right order).

ARG NODE_IMAGE=node:26-slim

FROM ${NODE_IMAGE} AS base
# Prisma needs OpenSSL to load its query engine.
RUN apt-get -o Acquire::Retries=5 update \
 && apt-get -o Acquire::Retries=5 install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1 \
    CI=1
RUN npm install --global pnpm@10.28.0 && npm cache clean --force
WORKDIR /repo

# ── Dependencies: cached until a package.json or the lockfile changes ──
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/admin/package.json apps/admin/
COPY apps/owner/package.json apps/owner/
COPY packages/contracts/package.json packages/contracts/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store

# ── Build the API and the two panels (none needs a running server) ──
FROM deps AS build
COPY packages packages
COPY design design
COPY apps/api apps/api
COPY apps/admin apps/admin
COPY apps/owner apps/owner
RUN pnpm --filter @search100/api db:generate \
 && pnpm --filter @search100/api build \
 && NEXT_OUTPUT=standalone pnpm --filter @search100/admin build \
 && NEXT_OUTPUT=standalone pnpm --filter @search100/owner build
# A copy of the API with production dependencies only, and its Prisma client.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter @search100/api deploy --prod --legacy --store-dir /pnpm/store /deploy/api \
 && cd apps/api && pnpm exec prisma generate --schema /deploy/api/prisma/schema.prisma

# ── Shared runtime: no build tools, runs as the unprivileged "node" user ──
FROM ${NODE_IMAGE} AS runtime
RUN apt-get -o Acquire::Retries=5 update \
 && apt-get -o Acquire::Retries=5 install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

FROM runtime AS api
COPY --from=build --chown=node:node /deploy/api /app
USER node
ENV HOST=0.0.0.0 \
    PORT=4100 \
    RUN_WORKER=false
EXPOSE 4100
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:4100/v1/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "dist/main.js"]

FROM runtime AS worker
# ffmpeg and ffprobe read video length and make poster frames.
RUN apt-get -o Acquire::Retries=5 update \
 && apt-get -o Acquire::Retries=5 install -y --no-install-recommends ffmpeg \
 && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=node:node /deploy/api /app
USER node
CMD ["node", "dist/worker.js"]

FROM runtime AS admin
COPY --from=build --chown=node:node /repo/apps/admin/.next/standalone /app
COPY --from=build --chown=node:node /repo/apps/admin/.next/static /app/apps/admin/.next/static
USER node
ENV HOSTNAME=0.0.0.0 \
    PORT=3200
EXPOSE 3200
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3200/robots.txt').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "apps/admin/server.js"]

FROM runtime AS owner
COPY --from=build --chown=node:node /repo/apps/owner/.next/standalone /app
COPY --from=build --chown=node:node /repo/apps/owner/.next/static /app/apps/owner/.next/static
USER node
ENV HOSTNAME=0.0.0.0 \
    PORT=3300
EXPOSE 3300
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3300/robots.txt').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "apps/owner/server.js"]

# ── The public site: built against the running API ──
FROM deps AS web-build
COPY packages packages
COPY design design
COPY apps/web apps/web
# Public values are written into the browser code at build time.
ARG SITE_URL
ARG NEXT_PUBLIC_MEDIA_CDN_URL
# Street-map tiles for the city, e.g. https://media.example.com/maps/hyderabad. Empty: pins on a plain grid.
ARG NEXT_PUBLIC_MAP_TILES_URL=
ARG NEXT_PUBLIC_SITE_NAME=Chalk
ARG NEXT_PUBLIC_DEFAULT_CITY=hyderabad
ARG API_URL=http://127.0.0.1:4100
RUN if [ -z "$SITE_URL" ] || [ -z "$NEXT_PUBLIC_MEDIA_CDN_URL" ]; then \
      echo "Build arguments SITE_URL and NEXT_PUBLIC_MEDIA_CDN_URL are required." >&2; exit 1; \
    fi \
 && NEXT_OUTPUT=standalone pnpm --filter @search100/web build

FROM runtime AS web
COPY --from=web-build --chown=node:node /repo/apps/web/.next/standalone /app
COPY --from=web-build --chown=node:node /repo/apps/web/.next/static /app/apps/web/.next/static
# The map's worker file (copied there by the build).
COPY --from=web-build --chown=node:node /repo/apps/web/public /app/apps/web/public
USER node
ENV HOSTNAME=0.0.0.0 \
    PORT=3100
EXPOSE 3100
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3100/robots.txt').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "apps/web/server.js"]

# ── Migrations and the seed ──
FROM build AS tools
CMD ["pnpm", "db:deploy"]

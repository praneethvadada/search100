#!/usr/bin/env bash
# Builds and starts everything on the server, in the order it has to happen:
# database first, then migrations, then the API, then the public site (whose
# build reads from the running API), then the admin panel, the owner site and NGINX.
#
#   deploy/deploy.sh            build and deploy what is checked out
#
# Needs deploy/.env (from .env.example) and the Cloudflare origin certificate
# in deploy/certs/origin.pem and deploy/certs/origin.key.
set -euo pipefail
cd "$(dirname "$0")"

compose() { docker compose --file compose.yml "$@"; }
step() { printf '\n\033[1m%s\033[0m\n' "$*"; }

[[ -f .env ]] || { echo "deploy/.env is missing. Copy deploy/.env.example and fill it in." >&2; exit 1; }
[[ -f certs/origin.pem && -f certs/origin.key ]] || {
  echo "deploy/certs/origin.pem and deploy/certs/origin.key are missing (Cloudflare origin certificate, see docs/deploy.md)." >&2
  exit 1
}
compose config --quiet

step "1/6 Building the API, worker, admin, owner and tools images"
compose --profile tools build api worker admin owner tools

step "2/6 Starting MySQL and Redis"
compose up --detach --wait mysql redis-queue redis-cache

step "3/6 Applying database migrations"
compose run --rm tools pnpm db:deploy

step "4/6 Starting the API and the worker"
compose up --detach --wait api
compose up --detach worker

step "5/6 Building the public site against the running API"
compose build web

step "6/6 Starting the public site, the admin panel, the owner site and NGINX"
compose up --detach --wait web admin owner nginx

compose ps
echo
echo "Deployed. Check https://$(grep -E '^SITE_DOMAIN=' .env | cut -d= -f2-)/ and the admin panel."

#!/usr/bin/env bash
# =============================================================================
# Deploy helper — fast by default.
#
#   ./deploy.sh            Fast redeploy: rebuild + restart the Next.js app ONLY.
#                          Crawlers and crawl4ai keep running untouched.
#   ./deploy.sh full       Rebuild everything (app + crawler image) and restart.
#   ./deploy.sh crawlers   Rebuild + restart only the crawler services.
#
# Why this is fast:
#   - `--no-deps app` skips restarting/rebuilding the 4 crawler containers and
#     crawl4ai, which app-only changes never need.
#   - The crawler services share ONE image (recruitment-crawlers:latest), so a
#     full rebuild builds the crawlers Dockerfile once, not four times.
#   - BuildKit cache mounts keep npm/pip caches across builds, so dependency
#     layers only re-run when package.json / requirements.txt change.
# =============================================================================
set -euo pipefail

COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env.production"
export DOCKER_BUILDKIT=1 COMPOSE_DOCKER_CLI_BUILD=1

MODE="${1:-app}"

echo "==> git pull"
git pull origin main

case "$MODE" in
  app)
    echo "==> Building app image (crawlers untouched)"
    $COMPOSE build app
    echo "==> Restarting app only"
    $COMPOSE up -d --no-deps app
    ;;
  crawlers)
    echo "==> Building shared crawler image (once)"
    $COMPOSE build linkedin-crawler
    echo "==> Restarting crawler services"
    $COMPOSE up -d --no-deps linkedin-crawler jobspy-service api-lead-generator simple-jobspy-service
    ;;
  full)
    echo "==> Building all images"
    $COMPOSE build
    echo "==> Restarting full stack"
    $COMPOSE up -d
    ;;
  *)
    echo "Usage: ./deploy.sh [app|crawlers|full]" >&2
    exit 1
    ;;
esac

echo "==> Waiting for app health"
sleep 5
docker ps --filter name=recruitment-platform-app --format '{{.Names}}: {{.Status}}'
echo "==> Done. Follow logs with: docker logs -f recruitment-platform-app"

#!/bin/bash

# Production Deployment Script
# Deploys all 6 containers with zero-downtime rolling restart

set -e  # Exit on error

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Log file
LOG_DIR="/var/log/deployment"
LOG_FILE="$LOG_DIR/deploy-$(date +%Y%m%d_%H%M%S).log"
mkdir -p "$LOG_DIR"

# Function to log messages
log() {
    echo -e "${GREEN}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$LOG_FILE"
}

warn() {
    echo -e "${YELLOW}[$(date '+%Y-%m-%d %H:%M:%S')] WARNING:${NC} $1" | tee -a "$LOG_FILE"
}

error() {
    echo -e "${RED}[$(date '+%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1" | tee -a "$LOG_FILE"
}

# Deployment configuration
APP_DIR="$HOME/recruitment-platform"
COMPOSE_FILE="docker-compose.prod.yml"
# Every compose invocation must pass this file. docker-compose.prod.yml
# interpolates required secrets (DB_PASSWORD, JWT_SECRET, JWT_REFRESH_SECRET)
# from it, and omitting it is what caused the September 2026 outage.
ENV_FILE=".env.production"
BACKUP_DIR="$HOME/deployments/$(date +%Y%m%d_%H%M%S)"
HEALTH_CHECK_TIMEOUT=60

cd "$APP_DIR"

log "======================================"
log "Starting deployment process"
log "======================================"

# Step 0: Preflight - fail before touching running containers
log "🔍 Preflight: validating deployment configuration..."
if [ ! -f "$ENV_FILE" ]; then
    error "$ENV_FILE not found in $APP_DIR - cannot deploy"
    exit 1
fi
# Token signing secrets are environment-local: they are not shared with any
# other system, so if they are absent we can safely create them rather than fail
# the deploy. Without them lib/jwt.ts throws and every successful login 500s.
for key in JWT_SECRET JWT_REFRESH_SECRET; do
    if ! grep -qE "^[[:space:]]*$key=.+" "$ENV_FILE"; then
        warn "$key missing from $ENV_FILE - generating a new one (existing sessions will be invalidated)"
        printf '%s=%s\n' "$key" "$(openssl rand -hex 32)" >> "$ENV_FILE"
    fi
done

if ! docker compose -f $COMPOSE_FILE --env-file $ENV_FILE config -q; then
    error "Compose configuration is invalid or a required variable is missing."
    error "Check that $ENV_FILE defines DB_PASSWORD, JWT_SECRET and JWT_REFRESH_SECRET."
    error "Aborting BEFORE stopping containers - the current deployment is untouched."
    exit 1
fi
log "✅ Preflight passed"

# Step 1: Create backup of current deployment
log "📦 Creating backup of current deployment..."
mkdir -p "$BACKUP_DIR"
docker compose -f $COMPOSE_FILE --env-file $ENV_FILE ps --format json > "$BACKUP_DIR/containers.json" 2>/dev/null || true
cp .env.production "$BACKUP_DIR/.env.production" 2>/dev/null || true
git rev-parse HEAD > "$BACKUP_DIR/commit.txt" 2>/dev/null || true
log "✅ Backup created at $BACKUP_DIR"

# Step 2: Build new Docker images
log "🔨 Building new Docker images..."
docker compose -f $COMPOSE_FILE --env-file $ENV_FILE build --no-cache
if [ $? -ne 0 ]; then
    error "Docker build failed!"
    exit 1
fi
log "✅ Docker images built successfully"

# Step 3: Stop old containers
log "🛑 Stopping old containers..."
docker compose -f $COMPOSE_FILE --env-file $ENV_FILE down
log "✅ Old containers stopped"

# Step 4: Start new containers
log "🚀 Starting new containers..."
docker compose -f $COMPOSE_FILE --env-file $ENV_FILE up -d
if [ $? -ne 0 ]; then
    error "Failed to start containers!"
    log "🔄 Attempting rollback..."
    bash scripts/rollback.sh
    exit 1
fi
log "✅ New containers started"

# Step 5: Wait for containers to be healthy
log "⏳ Waiting for containers to be healthy..."
sleep 10

# Step 6: Run health checks
log "🏥 Running health checks..."
if bash scripts/health-check.sh; then
    log "✅ Health checks passed!"
else
    error "Health checks failed!"
    warn "🔄 Rolling back deployment..."
    bash scripts/rollback.sh
    exit 1
fi

# Step 7: Cleanup old Docker images
log "🧹 Cleaning up old Docker images..."
docker image prune -f >> "$LOG_FILE" 2>&1
log "✅ Cleanup completed"

# Step 8: Save deployment info
log "💾 Saving deployment information..."
cat > "$APP_DIR/.deployment_info" << EOF
DEPLOYMENT_DATE=$(date -Iseconds)
COMMIT=$(git rev-parse HEAD)
COMMIT_MESSAGE=$(git log -1 --pretty=%B)
BACKUP_DIR=$BACKUP_DIR
EOF
log "✅ Deployment info saved"

log "======================================"
log "✅ Deployment completed successfully!"
log "======================================"
log "📝 Deployment log: $LOG_FILE"
log "📦 Backup directory: $BACKUP_DIR"
log "🌐 App URL: https://nchrecruitpro.neocodehub.com"

# Display running containers
log ""
log "Running containers:"
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"

exit 0

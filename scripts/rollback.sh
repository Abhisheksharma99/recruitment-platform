#!/bin/bash

# Rollback Script
# Rolls back to the previous deployment

set -e

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo "======================================"
echo "🔄 Starting rollback process..."
echo "======================================"

# Configuration
APP_DIR="$HOME/recruitment-platform"
COMPOSE_FILE="docker-compose.prod.yml"
ENV_FILE=".env.production"

cd "$APP_DIR"

# Check if we have backup information
if [ ! -f ".last_deployment" ]; then
    echo -e "${RED}❌ No previous deployment found!${NC}"
    echo "Cannot rollback without previous deployment information."
    exit 1
fi

PREVIOUS_COMMIT=$(cat .last_deployment)
echo -e "${YELLOW}Previous commit: $PREVIOUS_COMMIT${NC}"

# Check if backup directory exists
BACKUP_DIRS=$(ls -dt $HOME/deployments/*/ 2>/dev/null | head -1)
if [ -z "$BACKUP_DIRS" ]; then
    echo -e "${YELLOW}⚠ No backup directory found${NC}"
    echo "Attempting rollback using git reset..."
else
    LATEST_BACKUP=$(echo "$BACKUP_DIRS" | head -1)
    echo -e "${GREEN}Found backup: $LATEST_BACKUP${NC}"

    # Restore .env.production if exists in backup
    if [ -f "$LATEST_BACKUP/.env.production" ]; then
        echo "Restoring .env.production from backup..."
        cp "$LATEST_BACKUP/.env.production" .env.production
    fi
fi

# Stop current containers
echo "Stopping current containers..."
docker compose -f $COMPOSE_FILE --env-file $ENV_FILE down

# Reset to previous commit
echo "Resetting to previous commit..."
git fetch origin
git reset --hard $PREVIOUS_COMMIT

# Rebuild images
echo "Rebuilding Docker images..."
docker compose -f $COMPOSE_FILE --env-file $ENV_FILE build --no-cache

# Start containers
echo "Starting containers..."
docker compose -f $COMPOSE_FILE --env-file $ENV_FILE up -d

# Wait for containers to start
echo "Waiting for containers to start..."
sleep 10

# Run health checks
echo "Running health checks..."
if bash scripts/health-check.sh; then
    echo -e "${GREEN}✅ Rollback successful!${NC}"
    echo "Application restored to commit: $PREVIOUS_COMMIT"
else
    echo -e "${RED}❌ Rollback health checks failed!${NC}"
    echo "Manual intervention may be required."
    exit 1
fi

echo "======================================"
echo -e "${GREEN}✅ Rollback completed successfully${NC}"
echo "======================================"

exit 0

#!/bin/bash

# Database Sync Script
# Usage: ./scripts/db-sync.sh [prod-to-local|local-to-prod|backup-prod|backup-local]

set -e

# Use PostgreSQL 17 client tools
export PATH="/opt/homebrew/opt/postgresql@17/bin:$PATH"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PROD_HOST="148.113.196.149"
PROD_PORT="5432"
PROD_USER="recruitpro"
PROD_DB="recruitment_platform"

LOCAL_HOST="localhost"
LOCAL_PORT="5432"
LOCAL_USER="postgres"
LOCAL_DB="recruitment_platform"

BACKUP_DIR="./backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

# Function to display usage
usage() {
    echo -e "${YELLOW}Database Sync Script${NC}"
    echo ""
    echo "Usage: $0 [command]"
    echo ""
    echo "Commands:"
    echo "  prod-to-local    - Sync production database to local"
    echo "  local-to-prod    - Sync local database to production (USE WITH CAUTION!)"
    echo "  backup-prod      - Create backup of production database"
    echo "  backup-local     - Create backup of local database"
    echo "  restore-prod     - Restore production from a backup file"
    echo "  restore-local    - Restore local from a backup file"
    echo ""
    echo "Examples:"
    echo "  $0 prod-to-local"
    echo "  $0 backup-prod"
    echo ""
    exit 1
}

# Function to backup production database
backup_prod() {
    echo -e "${GREEN}📦 Backing up production database...${NC}"

    BACKUP_FILE="$BACKUP_DIR/prod_backup_${TIMESTAMP}.sql"

    PGPASSWORD='Intruder@1973' pg_dump \
        -h "$PROD_HOST" \
        -p "$PROD_PORT" \
        -U "$PROD_USER" \
        -d "$PROD_DB" \
        -F c \
        -b \
        -v \
        -f "$BACKUP_FILE"

    echo -e "${GREEN}✅ Production backup created: $BACKUP_FILE${NC}"

    # Create a plain SQL version as well for inspection
    BACKUP_FILE_SQL="$BACKUP_DIR/prod_backup_${TIMESTAMP}.sql.plain"
    PGPASSWORD='Intruder@1973' pg_dump \
        -h "$PROD_HOST" \
        -p "$PROD_PORT" \
        -U "$PROD_USER" \
        -d "$PROD_DB" \
        --clean \
        --if-exists \
        > "$BACKUP_FILE_SQL"

    echo -e "${GREEN}✅ Plain SQL backup created: $BACKUP_FILE_SQL${NC}"
    echo -e "${YELLOW}Backup size:${NC}"
    ls -lh "$BACKUP_FILE" "$BACKUP_FILE_SQL"
}

# Function to backup local database
backup_local() {
    echo -e "${GREEN}📦 Backing up local database...${NC}"

    BACKUP_FILE="$BACKUP_DIR/local_backup_${TIMESTAMP}.sql"

    PGPASSWORD='Intruder@1973' pg_dump \
        -h "$LOCAL_HOST" \
        -p "$LOCAL_PORT" \
        -U "$LOCAL_USER" \
        -d "$LOCAL_DB" \
        -F c \
        -b \
        -v \
        -f "$BACKUP_FILE"

    echo -e "${GREEN}✅ Local backup created: $BACKUP_FILE${NC}"

    # Create a plain SQL version as well
    BACKUP_FILE_SQL="$BACKUP_DIR/local_backup_${TIMESTAMP}.sql.plain"
    PGPASSWORD='Intruder@1973' pg_dump \
        -h "$LOCAL_HOST" \
        -p "$LOCAL_PORT" \
        -U "$LOCAL_USER" \
        -d "$LOCAL_DB" \
        --clean \
        --if-exists \
        > "$BACKUP_FILE_SQL"

    echo -e "${GREEN}✅ Plain SQL backup created: $BACKUP_FILE_SQL${NC}"
    echo -e "${YELLOW}Backup size:${NC}"
    ls -lh "$BACKUP_FILE" "$BACKUP_FILE_SQL"
}

# Function to sync production to local
prod_to_local() {
    echo -e "${YELLOW}⚠️  This will overwrite your local database!${NC}"
    echo -e "${YELLOW}Creating backup of local database first...${NC}"

    # Backup local first
    backup_local

    echo -e "${GREEN}🔄 Syncing production to local...${NC}"

    # Create temp backup of production
    TEMP_BACKUP="$BACKUP_DIR/temp_prod_sync_${TIMESTAMP}.sql"

    echo "1. Dumping production database..."
    PGPASSWORD='Intruder@1973' pg_dump \
        -h "$PROD_HOST" \
        -p "$PROD_PORT" \
        -U "$PROD_USER" \
        -d "$PROD_DB" \
        --clean \
        --if-exists \
        > "$TEMP_BACKUP"

    echo "2. Terminating active connections..."
    PGPASSWORD='Intruder@1973' psql \
        -h "$LOCAL_HOST" \
        -p "$LOCAL_PORT" \
        -U "$LOCAL_USER" \
        -d postgres \
        -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$LOCAL_DB' AND pid <> pg_backend_pid();" > /dev/null 2>&1

    echo "3. Dropping local database..."
    PGPASSWORD='Intruder@1973' psql \
        -h "$LOCAL_HOST" \
        -p "$LOCAL_PORT" \
        -U "$LOCAL_USER" \
        -d postgres \
        -c "DROP DATABASE IF EXISTS $LOCAL_DB;"

    echo "4. Creating local database..."
    PGPASSWORD='Intruder@1973' psql \
        -h "$LOCAL_HOST" \
        -p "$LOCAL_PORT" \
        -U "$LOCAL_USER" \
        -d postgres \
        -c "CREATE DATABASE $LOCAL_DB;"

    echo "5. Restoring to local database..."
    PGPASSWORD='Intruder@1973' psql \
        -h "$LOCAL_HOST" \
        -p "$LOCAL_PORT" \
        -U "$LOCAL_USER" \
        -d "$LOCAL_DB" \
        < "$TEMP_BACKUP"

    echo -e "${GREEN}✅ Production synced to local successfully!${NC}"
    echo -e "${YELLOW}Temp backup kept at: $TEMP_BACKUP${NC}"
}

# Function to sync local to production
local_to_prod() {
    echo -e "${RED}⚠️  WARNING: This will overwrite your PRODUCTION database!${NC}"
    echo -e "${RED}Are you absolutely sure? Type 'YES' to continue:${NC}"
    read -r confirmation

    if [ "$confirmation" != "YES" ]; then
        echo -e "${YELLOW}Aborted.${NC}"
        exit 0
    fi

    echo -e "${YELLOW}Creating backup of production database first...${NC}"

    # Backup production first
    backup_prod

    echo -e "${GREEN}🔄 Syncing local to production...${NC}"

    # Create temp backup of local
    TEMP_BACKUP="$BACKUP_DIR/temp_local_sync_${TIMESTAMP}.sql"

    echo "1. Dumping local database..."
    PGPASSWORD='Intruder@1973' pg_dump \
        -h "$LOCAL_HOST" \
        -p "$LOCAL_PORT" \
        -U "$LOCAL_USER" \
        -d "$LOCAL_DB" \
        --clean \
        --if-exists \
        > "$TEMP_BACKUP"

    echo "2. Restoring to production database..."
    PGPASSWORD='Intruder@1973' psql \
        -h "$PROD_HOST" \
        -p "$PROD_PORT" \
        -U "$PROD_USER" \
        -d "$PROD_DB" \
        < "$TEMP_BACKUP"

    echo -e "${GREEN}✅ Local synced to production successfully!${NC}"
    echo -e "${YELLOW}Temp backup kept at: $TEMP_BACKUP${NC}"
}

# Function to restore from backup
restore_prod() {
    echo -e "${YELLOW}Available production backups:${NC}"
    ls -lht "$BACKUP_DIR"/prod_backup_*.sql | head -10
    echo ""
    echo -e "${YELLOW}Enter backup filename to restore (or 'cancel' to abort):${NC}"
    read -r backup_file

    if [ "$backup_file" == "cancel" ]; then
        echo -e "${YELLOW}Aborted.${NC}"
        exit 0
    fi

    if [ ! -f "$backup_file" ]; then
        echo -e "${RED}Error: Backup file not found!${NC}"
        exit 1
    fi

    echo -e "${RED}⚠️  This will overwrite production database! Type 'YES' to confirm:${NC}"
    read -r confirmation

    if [ "$confirmation" != "YES" ]; then
        echo -e "${YELLOW}Aborted.${NC}"
        exit 0
    fi

    echo -e "${GREEN}🔄 Restoring production database...${NC}"

    PGPASSWORD='Intruder@1973' pg_restore \
        -h "$PROD_HOST" \
        -p "$PROD_PORT" \
        -U "$PROD_USER" \
        -d "$PROD_DB" \
        --clean \
        --if-exists \
        "$backup_file"

    echo -e "${GREEN}✅ Production database restored!${NC}"
}

# Function to restore local from backup
restore_local() {
    echo -e "${YELLOW}Available local backups:${NC}"
    ls -lht "$BACKUP_DIR"/local_backup_*.sql | head -10
    echo ""
    echo -e "${YELLOW}Enter backup filename to restore (or 'cancel' to abort):${NC}"
    read -r backup_file

    if [ "$backup_file" == "cancel" ]; then
        echo -e "${YELLOW}Aborted.${NC}"
        exit 0
    fi

    if [ ! -f "$backup_file" ]; then
        echo -e "${RED}Error: Backup file not found!${NC}"
        exit 1
    fi

    echo -e "${GREEN}🔄 Restoring local database...${NC}"

    PGPASSWORD='Intruder@1973' pg_restore \
        -h "$LOCAL_HOST" \
        -p "$LOCAL_PORT" \
        -U "$LOCAL_USER" \
        -d "$LOCAL_DB" \
        --clean \
        --if-exists \
        "$backup_file"

    echo -e "${GREEN}✅ Local database restored!${NC}"
}

# Main script logic
case "$1" in
    prod-to-local)
        prod_to_local
        ;;
    local-to-prod)
        local_to_prod
        ;;
    backup-prod)
        backup_prod
        ;;
    backup-local)
        backup_local
        ;;
    restore-prod)
        restore_prod
        ;;
    restore-local)
        restore_local
        ;;
    *)
        usage
        ;;
esac

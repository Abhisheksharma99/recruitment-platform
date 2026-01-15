#!/bin/bash

# Database Environment Switcher
# Usage: ./scripts/switch-db.sh [local|prod|prod-tunnel]

set -e

# Use PostgreSQL 17 client tools
export PATH="/opt/homebrew/opt/postgresql@17/bin:$PATH"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

ENV_FILE=".env"

usage() {
    echo -e "${YELLOW}Database Environment Switcher${NC}"
    echo ""
    echo "Usage: $0 [environment]"
    echo ""
    echo "Environments:"
    echo "  local        - Use local PostgreSQL (localhost:5432)"
    echo "  prod         - Use production PostgreSQL (direct connection)"
    echo "  prod-tunnel  - Use production via SSH tunnel (localhost:5433)"
    echo ""
    exit 1
}

switch_to_local() {
    echo -e "${GREEN}🔄 Switching to LOCAL database...${NC}"

    # Update DATABASE_URL in .env
    if grep -q "^DATABASE_URL=" "$ENV_FILE"; then
        # macOS compatible sed
        sed -i '' 's|^DATABASE_URL=.*|DATABASE_URL=postgresql://postgres:Intruder%401973@localhost:5432/recruitment_platform|' "$ENV_FILE"
    else
        echo "DATABASE_URL=postgresql://postgres:Intruder%401973@localhost:5432/recruitment_platform" >> "$ENV_FILE"
    fi

    echo -e "${GREEN}✅ Switched to LOCAL database${NC}"
    echo -e "${YELLOW}Connection: localhost:5432${NC}"
}

switch_to_prod() {
    echo -e "${GREEN}🔄 Switching to PRODUCTION database (direct)...${NC}"

    # Update DATABASE_URL in .env
    if grep -q "^DATABASE_URL=" "$ENV_FILE"; then
        sed -i '' 's|^DATABASE_URL=.*|DATABASE_URL=postgresql://recruitpro:Intruder%401973@148.113.196.149:5432/recruitment_platform|' "$ENV_FILE"
    else
        echo "DATABASE_URL=postgresql://recruitpro:Intruder%401973@148.113.196.149:5432/recruitment_platform" >> "$ENV_FILE"
    fi

    echo -e "${GREEN}✅ Switched to PRODUCTION database (direct connection)${NC}"
    echo -e "${YELLOW}Connection: 148.113.196.149:5432${NC}"
    echo -e "${YELLOW}Note: Make sure your IP is whitelisted on the server${NC}"
}

switch_to_prod_tunnel() {
    echo -e "${GREEN}🔄 Switching to PRODUCTION database (SSH tunnel)...${NC}"

    # Check if SSH tunnel is running
    if ! lsof -i:5433 > /dev/null 2>&1; then
        echo -e "${YELLOW}⚠️  SSH tunnel not detected on port 5433${NC}"
        echo -e "${YELLOW}Starting SSH tunnel...${NC}"
        ssh -L 5433:localhost:5432 ubuntu@148.113.196.149 -N -f
        sleep 2
        echo -e "${GREEN}✅ SSH tunnel started${NC}"
    else
        echo -e "${GREEN}✅ SSH tunnel already running${NC}"
    fi

    # Update DATABASE_URL in .env
    if grep -q "^DATABASE_URL=" "$ENV_FILE"; then
        sed -i '' 's|^DATABASE_URL=.*|DATABASE_URL=postgresql://recruitpro:Intruder%401973@localhost:5433/recruitment_platform|' "$ENV_FILE"
    else
        echo "DATABASE_URL=postgresql://recruitpro:Intruder%401973@localhost:5433/recruitment_platform" >> "$ENV_FILE"
    fi

    echo -e "${GREEN}✅ Switched to PRODUCTION database (via tunnel)${NC}"
    echo -e "${YELLOW}Connection: localhost:5433 (tunnels to production)${NC}"
}

# Show current configuration
show_current() {
    if [ -f "$ENV_FILE" ]; then
        CURRENT_DB=$(grep "^DATABASE_URL=" "$ENV_FILE" | cut -d'=' -f2-)
        echo -e "${YELLOW}Current DATABASE_URL:${NC}"
        echo "$CURRENT_DB"
    fi
}

# Main
case "$1" in
    local)
        switch_to_local
        show_current
        ;;
    prod)
        switch_to_prod
        show_current
        ;;
    prod-tunnel)
        switch_to_prod_tunnel
        show_current
        ;;
    *)
        show_current
        echo ""
        usage
        ;;
esac

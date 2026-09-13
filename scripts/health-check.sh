#!/bin/bash

# Health Check Script
# Verifies all services are running and healthy

set -e

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Configuration
MAX_WAIT=60
INTERVAL=5
FAILED=0

# Crawl4AI is an optional scraping helper. It is not in the app's depends_on and
# the platform serves traffic without it, so it must never trigger the automatic
# rollback in deploy.sh - an unpinned upstream image breaking is not a reason to
# revert a healthy application deployment.
WARNINGS=0
echo "======================================"
echo "Running health checks..."
echo "======================================"

# Function to check HTTP endpoint
check_http() {
    local url=$1
    local service_name=$2
    local max_attempts=$((MAX_WAIT / INTERVAL))
    local attempt=1

    echo -n "Checking $service_name... "

    while [ $attempt -le $max_attempts ]; do
        if curl -sf "$url" > /dev/null 2>&1; then
            echo -e "${GREEN}✓ OK${NC}"
            return 0
        fi
        sleep $INTERVAL
        attempt=$((attempt + 1))
    done

    echo -e "${RED}✗ FAILED${NC}"
    return 1
}

# Function to check container is running
check_container() {
    local container_name=$1
    local status=$(docker inspect -f '{{.State.Status}}' "$container_name" 2>/dev/null)

    echo -n "Checking container $container_name... "

    if [ "$status" = "running" ]; then
        echo -e "${GREEN}✓ Running${NC}"
        return 0
    else
        echo -e "${RED}✗ Not running (status: $status)${NC}"
        return 1
    fi
}

# Check all containers are running
echo ""
echo "1. Container Status Checks"
echo "----------------------------"

check_container "recruitment-platform-app" || FAILED=$((FAILED + 1))
check_container "linkedin-crawler" || FAILED=$((FAILED + 1))
check_container "jobspy-service" || FAILED=$((FAILED + 1))
check_container "api-lead-generator" || FAILED=$((FAILED + 1))
check_container "simple-jobspy-service" || FAILED=$((FAILED + 1))
check_container "crawl4ai" || WARNINGS=$((WARNINGS + 1))  # optional, non-fatal

# Check HTTP endpoints
echo ""
echo "2. HTTP Health Checks"
echo "----------------------------"

check_http "http://localhost:3000" "Next.js App" || FAILED=$((FAILED + 1))
check_http "http://localhost:5004/health" "LinkedIn Crawler" || FAILED=$((FAILED + 1))
check_http "http://localhost:5002/health" "JobSpy Service" || FAILED=$((FAILED + 1))
check_http "http://localhost:5001/health" "API Lead Generator" || FAILED=$((FAILED + 1))
check_http "http://localhost:5003/health" "Simple JobSpy" || FAILED=$((FAILED + 1))
check_http "http://localhost:11235/health" "Crawl4AI" || WARNINGS=$((WARNINGS + 1))  # optional, non-fatal

# Check database connectivity from main app
echo ""
echo "3. Database Connectivity"
echo "----------------------------"

echo -n "Checking database connection... "
if docker exec recruitment-platform-app node -e "
const net = require('net');
const client = new net.Socket();
client.setTimeout(5000);
client.on('connect', () => { client.destroy(); process.exit(0); });
client.on('timeout', () => { client.destroy(); process.exit(1); });
client.on('error', () => { process.exit(1); });
client.connect(5432, '172.17.0.1');
" 2>/dev/null; then
    echo -e "${GREEN}✓ OK${NC}"
else
    echo -e "${RED}✗ FAILED${NC}"
    FAILED=$((FAILED + 1))
fi

# Summary
echo ""
echo "======================================"
if [ $FAILED -eq 0 ]; then
    if [ $WARNINGS -gt 0 ]; then
        echo -e "${YELLOW}⚠️  $WARNINGS optional service check(s) failed (Crawl4AI) - scraping features are degraded.${NC}"
    fi
    echo -e "${GREEN}✅ All critical health checks passed!${NC}"
    echo "======================================"
    exit 0
else
    echo -e "${RED}❌ $FAILED health check(s) failed!${NC}"
    echo "======================================"
    exit 1
fi

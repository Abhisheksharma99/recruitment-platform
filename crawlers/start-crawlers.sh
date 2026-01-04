#!/bin/bash

# Lead Generation Crawlers Startup Script
# Optimized for GCP Free Tier VM (900MB RAM, 1 CPU)

set -e

echo "🚀 Starting Lead Generation Crawlers..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if .env file exists
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚠️  .env file not found. Creating from .env.example...${NC}"
    cp .env.example .env
    echo -e "${RED}❌ Please update .env file with your configuration and run again.${NC}"
    exit 1
fi

# Load environment variables
source .env

# Function to check if a port is in use
check_port() {
    if lsof -Pi :$1 -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo -e "${YELLOW}⚠️  Port $1 is already in use${NC}"
        return 1
    else
        return 0
    fi
}

# Function to start a crawler service
start_service() {
    local service_name=$1
    local service_file=$2
    local port=$3

    echo -e "${GREEN}▶ Starting $service_name on port $port...${NC}"

    if check_port $port; then
        nohup python services/$service_file > logs/${service_name}.log 2>&1 &
        echo $! > logs/${service_name}.pid
        echo -e "${GREEN}✅ $service_name started (PID: $!)${NC}"
    else
        echo -e "${RED}❌ Cannot start $service_name - port $port is in use${NC}"
    fi
}

# Create logs directory
mkdir -p logs

# Start services based on environment configuration
echo -e "\n${GREEN}Starting Crawler Services...${NC}\n"

# 1. LinkedIn Direct Crawler
start_service "LinkedIn-Crawler" "linkedin_direct_crawler.py" "${LINKEDIN_CRAWLER_PORT:-5004}"

# 2. JobSpy Service
start_service "JobSpy-Service" "jobspy_service.py" "${JOBSPY_PORT:-5002}"

# 3. API Lead Generator (Main crawler)
start_service "API-Lead-Generator" "api_lead_generator.py" "${API_LEAD_GEN_PORT:-5001}"

echo -e "\n${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}✅ All crawlers started successfully!${NC}\n"

echo "📊 Service Status:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🔹 LinkedIn Crawler:    http://localhost:${LINKEDIN_CRAWLER_PORT:-5004}/health"
echo "🔹 JobSpy Service:      http://localhost:${JOBSPY_PORT:-5002}/health"
echo "🔹 API Lead Generator:  http://localhost:${API_LEAD_GEN_PORT:-5001}/health"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo -e "\n📝 Logs: ./logs/"
echo "🛑 Stop services: ./stop-crawlers.sh"
echo "📊 View logs: tail -f logs/*.log"

# Wait a bit and check if services are running
sleep 3

echo -e "\n${GREEN}Checking service health...${NC}"
for port in ${LINKEDIN_CRAWLER_PORT:-5004} ${JOBSPY_PORT:-5002} ${API_LEAD_GEN_PORT:-5001}; do
    if curl -f http://localhost:$port/health >/dev/null 2>&1; then
        echo -e "${GREEN}✅ Service on port $port is healthy${NC}"
    else
        echo -e "${YELLOW}⚠️  Service on port $port is not responding yet (may need more time)${NC}"
    fi
done

echo -e "\n${GREEN}🎉 Crawler services are ready!${NC}"

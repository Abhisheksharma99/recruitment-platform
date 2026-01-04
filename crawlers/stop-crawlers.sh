#!/bin/bash

# Stop Lead Generation Crawlers

echo "🛑 Stopping Lead Generation Crawlers..."

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Function to stop a service
stop_service() {
    local service_name=$1
    local pid_file="logs/${service_name}.pid"

    if [ -f "$pid_file" ]; then
        pid=$(cat "$pid_file")
        if ps -p $pid > /dev/null 2>&1; then
            echo -e "${GREEN}Stopping $service_name (PID: $pid)...${NC}"
            kill $pid
            rm "$pid_file"
            echo -e "${GREEN}✅ $service_name stopped${NC}"
        else
            echo -e "${RED}⚠️  $service_name process not found${NC}"
            rm "$pid_file"
        fi
    else
        echo -e "${RED}⚠️  No PID file found for $service_name${NC}"
    fi
}

# Stop all services
stop_service "LinkedIn-Crawler"
stop_service "JobSpy-Service"
stop_service "API-Lead-Generator"

echo -e "\n${GREEN}✅ All crawler services stopped${NC}"

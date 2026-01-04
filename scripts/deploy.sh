#!/bin/bash

################################################################################
# Manual Deployment Script for Recruitment Platform
#
# Usage: ./deploy.sh [server_user@server_ip]
# Example: ./deploy.sh deployment@123.45.67.89
################################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SERVER=${1:-}
DEPLOYMENT_DIR="recruitment-platform"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
DEPLOYMENT_ARCHIVE="deployment-${TIMESTAMP}.tar.gz"

################################################################################
# Helper Functions
################################################################################

print_header() {
    echo -e "\n${BLUE}═══════════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════════${NC}\n"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}!${NC} $1"
}

print_info() {
    echo -e "${BLUE}→${NC} $1"
}

################################################################################
# Validation
################################################################################

print_header "Deployment Script - Recruitment Platform"

if [ -z "$SERVER" ]; then
    print_error "Server address not provided"
    echo ""
    echo "Usage: $0 [user@server_ip]"
    echo "Example: $0 deployment@123.45.67.89"
    exit 1
fi

print_info "Server: $SERVER"
print_info "Deployment archive: $DEPLOYMENT_ARCHIVE"
echo ""

################################################################################
# Step 1: Build Application
################################################################################

print_header "Step 1: Building Application"

print_info "Installing dependencies..."
npm ci

print_info "Building Next.js application..."
npm run build

print_success "Build completed"

################################################################################
# Step 2: Create Deployment Package
################################################################################

print_header "Step 2: Creating Deployment Package"

print_info "Packaging application files..."

# Create temporary directory for deployment files
mkdir -p deploy-temp

# Copy necessary files
cp -r .next deploy-temp/
cp -r public deploy-temp/
cp package.json deploy-temp/
cp package-lock.json deploy-temp/
cp ecosystem.config.js deploy-temp/
cp .env.example deploy-temp/

# Create archive
cd deploy-temp
tar -czf ../$DEPLOYMENT_ARCHIVE .
cd ..

# Cleanup temporary directory
rm -rf deploy-temp

ARCHIVE_SIZE=$(du -h $DEPLOYMENT_ARCHIVE | cut -f1)
print_success "Package created: $DEPLOYMENT_ARCHIVE ($ARCHIVE_SIZE)"

################################################################################
# Step 3: Upload to Server
################################################################################

print_header "Step 3: Uploading to Server"

print_info "Uploading deployment package..."

scp $DEPLOYMENT_ARCHIVE $SERVER:~/

print_success "Upload completed"

################################################################################
# Step 4: Deploy on Server
################################################################################

print_header "Step 4: Deploying on Server"

print_info "Extracting and installing on server..."

ssh $SERVER << EOF
set -e

echo "→ Creating app directory..."
mkdir -p ~/${DEPLOYMENT_DIR}

echo "→ Extracting deployment package..."
tar -xzf ~/$DEPLOYMENT_ARCHIVE -C ~/${DEPLOYMENT_DIR}

echo "→ Navigating to app directory..."
cd ~/${DEPLOYMENT_DIR}

echo "→ Installing production dependencies..."
npm install --production --frozen-lockfile

echo "→ Setting up environment..."
if [ ! -f .env ]; then
    echo "⚠ No .env file found, copying from .env.example"
    cp .env.example .env
    echo "⚠ Please update .env with your production values"
fi

echo "→ Creating logs directory..."
mkdir -p logs

echo "→ Reloading PM2..."
pm2 reload ecosystem.config.js --update-env || pm2 start ecosystem.config.js

echo "→ Saving PM2 configuration..."
pm2 save

echo "→ Cleaning up deployment archive..."
rm ~/$DEPLOYMENT_ARCHIVE

echo "✓ Deployment completed successfully!"
EOF

print_success "Deployment completed on server"

################################################################################
# Step 5: Verify Deployment
################################################################################

print_header "Step 5: Verifying Deployment"

print_info "Checking application status..."

ssh $SERVER << 'EOF'
echo "PM2 Status:"
pm2 status

echo -e "\nRecent Logs (last 20 lines):"
pm2 logs recruitment-platform --lines 20 --nostream
EOF

print_success "Verification completed"

################################################################################
# Step 6: Cleanup Local Files
################################################################################

print_header "Step 6: Cleanup"

print_info "Removing local deployment archive..."
rm $DEPLOYMENT_ARCHIVE

print_success "Cleanup completed"

################################################################################
# Summary
################################################################################

print_header "Deployment Summary"

echo -e "${GREEN}✓ Deployment completed successfully!${NC}"
echo ""
echo "Server: $SERVER"
echo "Deployment archive: $DEPLOYMENT_ARCHIVE"
echo "Timestamp: $TIMESTAMP"
echo ""
echo "Next steps:"
echo "  1. Verify the application is running: ssh $SERVER 'pm2 status'"
echo "  2. Check logs: ssh $SERVER 'pm2 logs recruitment-platform'"
echo "  3. Update .env file with production values if needed"
echo ""

################################################################################
# Post-Deployment Commands
################################################################################

read -p "Do you want to view live logs? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    ssh $SERVER 'pm2 logs recruitment-platform'
fi

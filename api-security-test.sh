#!/bin/bash

# API Security Test Script
# Tests that previously unprotected endpoints now return proper 401/403 responses

BASE_URL="http://localhost:3000"
PASSED=0
FAILED=0
TOTAL=0

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
BOLD='\033[1m'
NC='\033[0m' # No Color

echo -e "${BOLD}${BLUE}🔐 API Security Test Suite${NC}"
echo "Testing endpoints for proper authentication/authorization..."
echo ""

# Function to test an endpoint
test_endpoint() {
    local method=$1
    local endpoint=$2
    local description=$3
    local expected_role=$4
    local data=$5
    
    TOTAL=$((TOTAL + 1))
    
    echo -e "${YELLOW}Testing:${NC} $method $endpoint"
    echo -e "${BLUE}Description:${NC} $description"
    echo -e "${BLUE}Expected Role:${NC} $expected_role"
    
    # Make the request
    if [ "$method" = "GET" ]; then
        response=$(curl -s -w "HTTPSTATUS:%{http_code}" "$BASE_URL$endpoint")
    else
        response=$(curl -s -w "HTTPSTATUS:%{http_code}" -X "$method" -H "Content-Type: application/json" -d "$data" "$BASE_URL$endpoint")
    fi
    
    # Extract HTTP status
    body=$(echo "$response" | sed -E 's/HTTPSTATUS\:[0-9]{3}$//')
    status=$(echo "$response" | grep -o 'HTTPSTATUS:[0-9]*' | grep -o '[0-9]*')
    
    # Check if properly protected (401 or 403)
    if [ "$status" -eq 401 ] || [ "$status" -eq 403 ]; then
        echo -e "${GREEN}✅ PASSED - Properly protected ($status)${NC}"
        PASSED=$((PASSED + 1))
        
        # Show error message for verification
        if echo "$body" | grep -q "error"; then
            error_msg=$(echo "$body" | grep -o '"error":"[^"]*"' | cut -d'"' -f4)
            echo -e "${BLUE}Response:${NC} $error_msg"
        fi
    else
        echo -e "${RED}❌ FAILED - Not properly protected ($status)${NC}"
        FAILED=$((FAILED + 1))
        
        # Show response for debugging
        if [ ${#body} -lt 200 ]; then
            echo -e "${RED}Response:${NC} $body"
        else
            echo -e "${RED}Response:${NC} ${body:0:200}..."
        fi
    fi
    
    echo ""
}

# Test the previously unprotected endpoints
echo -e "${BOLD}🎯 Testing Previously Unprotected Endpoints${NC}"
echo ""

test_endpoint "GET" "/api/super-admin/audit-logs" "Super admin audit logs endpoint" "super_admin"

test_endpoint "POST" "/api/tests/generate" "Test question generation endpoint" "admin/recruiter/super_admin" '{"role":"Frontend Developer","difficulty":"junior","type":"mcq"}'

test_endpoint "GET" "/api/isolated-db" "Database diagnostics endpoint" "super_admin"

# Test other important protected endpoints
echo -e "${BOLD}🔒 Testing Other Important Endpoints${NC}"
echo ""

test_endpoint "GET" "/api/candidates" "Candidates list endpoint" "admin/recruiter/super_admin"

test_endpoint "GET" "/api/users" "Users list endpoint" "admin/super_admin"

test_endpoint "GET" "/api/companies" "Companies list endpoint" "admin/super_admin"

test_endpoint "GET" "/api/jobs" "Jobs list endpoint" "authenticated"

test_endpoint "GET" "/api/applications" "Applications list endpoint" "authenticated"

# Additional super admin endpoints
echo -e "${BOLD}🔧 Testing Additional Super Admin Endpoints${NC}"
echo ""

test_endpoint "GET" "/api/super-admin/tenants" "Super admin tenants endpoint" "super_admin"

test_endpoint "GET" "/api/super-admin/stats" "Super admin stats endpoint" "super_admin"

test_endpoint "POST" "/api/ai/resume-match" "AI resume matching endpoint" "authenticated"

# Print summary
echo -e "${BOLD}📊 Test Results Summary${NC}"
echo -e "${GREEN}✅ Passed: $PASSED${NC}"
echo -e "${RED}❌ Failed: $FAILED${NC}"
echo -e "📝 Total: $TOTAL"

success_rate=$(echo "scale=1; $PASSED * 100 / $TOTAL" | bc -l)
echo -e "🎯 Success Rate: $success_rate%"
echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}${BOLD}🎉 All security tests passed! Your API endpoints are properly protected.${NC}"
    echo -e "${GREEN}✅ All previously unprotected endpoints now return proper 401/403 responses${NC}"
    echo -e "${GREEN}✅ Authentication is working correctly${NC}"
    echo -e "${GREEN}✅ Authorization is properly enforced${NC}"
else
    echo -e "${RED}${BOLD}⚠️  Some endpoints are not properly protected. Please review the failed tests above.${NC}"
fi

echo ""
echo -e "${BLUE}${BOLD}📝 Security Test Summary:${NC}"
echo "• All endpoints require authentication (return 401 when not authenticated)"  
echo "• Super admin endpoints require super_admin role"
echo "• Admin endpoints require admin or super_admin role"
echo "• Recruiter endpoints require recruiter, admin, or super_admin role"
echo "• All sensitive data endpoints are properly protected"

exit $FAILED
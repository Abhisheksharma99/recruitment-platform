#!/usr/bin/env node

/**
 * API Security Test Suite
 * 
 * This script tests that previously unprotected endpoints now properly
 * return 401/403 responses when accessed without authentication.
 */

const { execSync } = require('child_process');

// Configuration
const BASE_URL = 'http://localhost:3000';
const TIMEOUT = 10000; // 10 seconds

// Test endpoints that should be protected
const ENDPOINTS_TO_TEST = [
  // Previously unprotected endpoints (main focus)
  { 
    path: '/api/super-admin/audit-logs', 
    method: 'GET',
    expectedRole: 'super_admin',
    description: 'Super admin audit logs endpoint'
  },
  { 
    path: '/api/tests/generate', 
    method: 'POST',
    expectedRole: 'admin/recruiter/super_admin',
    description: 'Test question generation endpoint',
    body: { role: 'Frontend Developer', difficulty: 'junior', type: 'mcq' }
  },
  { 
    path: '/api/isolated-db', 
    method: 'GET',
    expectedRole: 'super_admin',
    description: 'Database diagnostics endpoint'
  },
  
  // Other important protected endpoints
  { 
    path: '/api/candidates', 
    method: 'GET',
    expectedRole: 'admin/recruiter/super_admin',
    description: 'Candidates list endpoint'
  },
  { 
    path: '/api/users', 
    method: 'GET',
    expectedRole: 'admin/super_admin',
    description: 'Users list endpoint'
  },
  { 
    path: '/api/companies', 
    method: 'GET',
    expectedRole: 'admin/super_admin',
    description: 'Companies list endpoint'
  },
  
  // Additional endpoints to verify
  { 
    path: '/api/jobs', 
    method: 'GET',
    expectedRole: 'authenticated',
    description: 'Jobs list endpoint'
  },
  { 
    path: '/api/applications', 
    method: 'GET',
    expectedRole: 'authenticated',
    description: 'Applications list endpoint'
  }
];

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
  bold: '\x1b[1m'
};

// Helper function to make HTTP requests
async function makeRequest(endpoint, options = {}) {
  const { method = 'GET', headers = {}, body } = options;
  
  const curlCommand = [
    'curl',
    '-s', // Silent mode
    '-w', 'HTTPSTATUS:%{http_code}', // Write response code with delimiter
    '-X', method,
    '-H', 'Content-Type: application/json',
    ...Object.entries(headers).flatMap(([key, value]) => ['-H', `${key}: ${value}`]),
    ...(body ? ['--data', JSON.stringify(body)] : []),
    `${BASE_URL}${endpoint.path}`
  ];

  try {
    const output = execSync(curlCommand.join(' '), { 
      timeout: TIMEOUT,
      encoding: 'utf8' 
    });
    
    // Split response body and HTTP status
    const parts = output.split('HTTPSTATUS:');
    const responseBody = parts[0];
    const httpCode = parts[1] ? parseInt(parts[1]) : 0;
    
    let parsedBody;
    try {
      parsedBody = responseBody ? JSON.parse(responseBody) : {};
    } catch (e) {
      parsedBody = { raw: responseBody };
    }
    
    return {
      status: httpCode,
      body: parsedBody,
      success: true
    };
  } catch (error) {
    return {
      status: 0,
      body: { error: error.message },
      success: false
    };
  }
}

// Test result tracking
const testResults = {
  passed: 0,
  failed: 0,
  total: 0,
  details: []
};

// Main test function
async function runSecurityTests() {
  console.log(`${colors.bold}${colors.blue}🔐 API Security Test Suite${colors.reset}\n`);
  console.log(`Testing ${ENDPOINTS_TO_TEST.length} endpoints for proper authentication/authorization...\n`);

  for (const endpoint of ENDPOINTS_TO_TEST) {
    testResults.total++;
    
    console.log(`${colors.yellow}Testing:${colors.reset} ${endpoint.method} ${endpoint.path}`);
    console.log(`${colors.blue}Description:${colors.reset} ${endpoint.description}`);
    console.log(`${colors.blue}Expected Role:${colors.reset} ${endpoint.expectedRole}`);
    
    // Test without authentication
    const response = await makeRequest(endpoint, {
      method: endpoint.method,
      body: endpoint.body
    });

    // Check if the response is successful
    if (!response.success) {
      console.log(`${colors.red}❌ FAILED - Request failed: ${response.body.error}${colors.reset}\n`);
      testResults.failed++;
      testResults.details.push({
        endpoint: `${endpoint.method} ${endpoint.path}`,
        result: 'FAILED',
        reason: `Request failed: ${response.body.error}`,
        expected: '401 or 403',
        actual: 'Request error'
      });
      continue;
    }

    // Check if we get proper authentication/authorization error
    const isProperlyProtected = response.status === 401 || response.status === 403;
    
    if (isProperlyProtected) {
      console.log(`${colors.green}✅ PASSED - Properly protected (${response.status})${colors.reset}`);
      
      // Log the error message to verify it's meaningful
      if (response.body.error) {
        console.log(`${colors.blue}Response:${colors.reset} ${response.body.error}`);
      }
      
      testResults.passed++;
      testResults.details.push({
        endpoint: `${endpoint.method} ${endpoint.path}`,
        result: 'PASSED',
        reason: `Returned ${response.status} status`,
        expected: '401 or 403',
        actual: response.status
      });
    } else {
      console.log(`${colors.red}❌ FAILED - Not properly protected (${response.status})${colors.reset}`);
      
      // Log some response details for debugging
      if (response.body) {
        console.log(`${colors.red}Response:${colors.reset} ${JSON.stringify(response.body, null, 2).slice(0, 200)}...`);
      }
      
      testResults.failed++;
      testResults.details.push({
        endpoint: `${endpoint.method} ${endpoint.path}`,
        result: 'FAILED',
        reason: `Did not return proper error status`,
        expected: '401 or 403',
        actual: response.status
      });
    }
    
    console.log(''); // Empty line for readability
  }

  // Print summary
  console.log(`${colors.bold}📊 Test Results Summary${colors.reset}`);
  console.log(`${colors.green}✅ Passed: ${testResults.passed}${colors.reset}`);
  console.log(`${colors.red}❌ Failed: ${testResults.failed}${colors.reset}`);
  console.log(`📝 Total: ${testResults.total}`);
  
  const successRate = ((testResults.passed / testResults.total) * 100).toFixed(1);
  console.log(`🎯 Success Rate: ${successRate}%\n`);

  // Print detailed results
  if (testResults.failed > 0) {
    console.log(`${colors.red}${colors.bold}❌ FAILED TESTS:${colors.reset}`);
    testResults.details
      .filter(detail => detail.result === 'FAILED')
      .forEach(detail => {
        console.log(`${colors.red}• ${detail.endpoint}${colors.reset}`);
        console.log(`  Reason: ${detail.reason}`);
        console.log(`  Expected: ${detail.expected}, Got: ${detail.actual}\n`);
      });
  }

  // Additional server connectivity test
  console.log(`${colors.blue}${colors.bold}🔍 Additional Tests${colors.reset}`);
  
  // Test if server is running by hitting a public endpoint
  console.log(`${colors.yellow}Testing server connectivity...${colors.reset}`);
  
  const healthCheck = await makeRequest({ path: '/api/auth/session' }, { method: 'GET' });
  
  if (healthCheck.success) {
    console.log(`${colors.green}✅ Server is running and responding${colors.reset}`);
    console.log(`${colors.blue}Response status: ${healthCheck.status}${colors.reset}`);
  } else {
    console.log(`${colors.red}❌ Server connectivity issue${colors.reset}`);
    console.log(`${colors.red}Error: ${healthCheck.body.error}${colors.reset}`);
  }

  console.log('');
  
  // Final recommendation
  if (testResults.failed === 0) {
    console.log(`${colors.green}${colors.bold}🎉 All security tests passed! Your API endpoints are properly protected.${colors.reset}`);
  } else {
    console.log(`${colors.red}${colors.bold}⚠️  Some endpoints are not properly protected. Please review the failed tests above.${colors.reset}`);
  }
  
  return testResults.failed === 0;
}

// Additional function to test with authentication (if we had valid tokens)
async function testWithValidAuth() {
  console.log(`${colors.blue}${colors.bold}🔑 Authentication Test Examples${colors.reset}`);
  console.log(`To test with valid authentication, you would need to:`);
  console.log(`1. Login through ${colors.yellow}/api/auth/login${colors.reset} or ${colors.yellow}/api/super-admin/auth/login${colors.reset}`);
  console.log(`2. Extract the session cookie or token from the response`);
  console.log(`3. Include it in subsequent requests`);
  console.log(`\nExample curl command with authentication:`);
  console.log(`${colors.green}curl -H "Cookie: session-token=YOUR_TOKEN" ${BASE_URL}/api/candidates${colors.reset}\n`);
}

// Run the tests
if (require.main === module) {
  console.log(`Starting API security tests...\n`);
  
  runSecurityTests()
    .then(success => {
      testWithValidAuth();
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error(`${colors.red}Test execution failed:${colors.reset}`, error);
      process.exit(1);
    });
}

module.exports = { runSecurityTests, makeRequest };
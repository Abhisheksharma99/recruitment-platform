#!/usr/bin/env npx tsx

import * as dotenv from 'dotenv'
dotenv.config()

import { enhancedAuditLogger } from "../lib/enhanced-audit-logger"
import { executeQuery } from "../lib/db"

async function debugSanitization() {
  console.log("🔍 Debugging Sanitization Issue")
  console.log("==============================")

  const testLogId = `debug_${Date.now()}`

  // Test data with sensitive information
  const testRequestBody = {
    username: "testuser",
    password: "super-secret-password", // Should be sanitized
    apiKey: "abc123def456", // Should be sanitized
    normalData: "this should remain"
  }

  console.log("Original request body:", JSON.stringify(testRequestBody, null, 2))

  await enhancedAuditLogger.logEnhanced(
    {
      userId: testLogId,
      userName: "Debug Test User",
      userRole: "test",
      ipAddress: "127.0.0.1",
      userAgent: "debug-script"
    },
    {
      action: "debug_sanitization",
      severity: "low",
      requestBody: testRequestBody,
      details: {
        testId: testLogId,
        testType: "debug"
      },
      tags: ["debug", "sanitization"]
    }
  )

  await enhancedAuditLogger.flush()

  // Check what was actually stored
  const result = await executeQuery(
    "SELECT request_body FROM audit_logs WHERE by_user = $1 AND action = 'debug_sanitization'",
    [testLogId]
  )

  if (result.rows.length === 0) {
    console.log("❌ No log entry found")
    return
  }

  const storedRequestBody = result.rows[0].request_body
  console.log("Stored request_body type:", typeof storedRequestBody)
  console.log("Stored request_body value:", storedRequestBody)

  if (typeof storedRequestBody === 'string') {
    try {
      const parsedBody = JSON.parse(storedRequestBody)
      console.log("Parsed body:", JSON.stringify(parsedBody, null, 2))

      // Check sanitization
      if (parsedBody.password === "[REDACTED]") {
        console.log("✅ Password correctly sanitized")
      } else {
        console.log("❌ Password not sanitized:", parsedBody.password)
      }

      if (parsedBody.apiKey === "[REDACTED]") {
        console.log("✅ API key correctly sanitized")
      } else {
        console.log("❌ API key not sanitized:", parsedBody.apiKey)
      }

    } catch (error) {
      console.log("❌ Failed to parse stored JSON:", error.message)
      console.log("Raw value:", storedRequestBody)
    }
  } else {
    console.log("❌ Request body is not stored as string")
  }

  // Cleanup
  await executeQuery(
    "DELETE FROM audit_logs WHERE by_user = $1 AND action = 'debug_sanitization'",
    [testLogId]
  )

  console.log("🧹 Cleaned up debug entries")
}

if (require.main === module) {
  debugSanitization().catch(console.error)
}

export { debugSanitization }
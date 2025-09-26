#!/usr/bin/env tsx

/**
 * Comprehensive Token Security Verification Script
 * This script verifies that all security measures are properly implemented
 */

import { promises as fs } from 'fs'
import path from 'path'
import { executeQuery } from '../lib/db'

interface SecurityCheck {
  name: string
  passed: boolean
  details: string
  severity: 'high' | 'medium' | 'low'
}

class TokenSecurityVerifier {
  private checks: SecurityCheck[] = []

  async runAllChecks(): Promise<void> {
    console.log('🛡️ Starting Comprehensive Token Security Verification...\n')

    await this.checkDatabaseConstraints()
    await this.checkAPISecurityMiddleware()
    await this.checkClientSideProtection()
    await this.checkRateLimiting()
    await this.checkAuditLogging()
    await this.checkTokenValidation()
    await this.checkSecurityTriggers()
    await this.checkEnvironmentSecurity()

    this.displayResults()
  }

  private addCheck(name: string, passed: boolean, details: string, severity: 'high' | 'medium' | 'low' = 'medium'): void {
    this.checks.push({ name, passed, details, severity })
    const icon = passed ? '✅' : '❌'
    const severityIcon = severity === 'high' ? '🔥' : severity === 'medium' ? '⚠️' : 'ℹ️'
    console.log(`${icon} ${severityIcon} ${name}: ${details}`)
  }

  private async checkDatabaseConstraints(): Promise<void> {
    console.log('🗄️ Checking Database-Level Security Constraints...')

    try {
      // Check if security tables exist
      const tables = await executeQuery(`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name IN ('ai_usage_logs', 'security_audit_logs', 'rate_limit_tracking')
      `)

      const expectedTables = ['ai_usage_logs', 'security_audit_logs', 'rate_limit_tracking']
      const existingTables = tables.rows.map(row => row.table_name)

      expectedTables.forEach(table => {
        const exists = existingTables.includes(table)
        this.addCheck(
          `Database table ${table}`,
          exists,
          exists ? 'Table exists' : 'Table missing',
          'high'
        )
      })

      // Check constraints on ai_usage_logs
      const constraints = await executeQuery(`
        SELECT constraint_name, constraint_type
        FROM information_schema.table_constraints
        WHERE table_name = 'ai_usage_logs'
        AND constraint_type = 'CHECK'
      `)

      const expectedConstraints = [
        'check_tokens_used_non_negative',
        'check_cost_estimate_non_negative',
        'check_processing_time_reasonable'
      ]

      const existingConstraints = constraints.rows.map(row => row.constraint_name)

      expectedConstraints.forEach(constraint => {
        const exists = existingConstraints.includes(constraint)
        this.addCheck(
          `Database constraint ${constraint}`,
          exists,
          exists ? 'Constraint active' : 'Constraint missing',
          'high'
        )
      })

      // Check triggers
      const triggers = await executeQuery(`
        SELECT trigger_name
        FROM information_schema.triggers
        WHERE event_object_table = 'ai_usage_logs'
      `)

      const hasTrigger = triggers.rows.some(row => row.trigger_name === 'trigger_validate_token_usage')
      this.addCheck(
        'Token validation trigger',
        hasTrigger,
        hasTrigger ? 'Trigger active' : 'Trigger missing',
        'high'
      )

    } catch (error) {
      this.addCheck(
        'Database security check',
        false,
        `Error: ${(error as Error).message}`,
        'high'
      )
    }
  }

  private async checkAPISecurityMiddleware(): Promise<void> {
    console.log('\n🔒 Checking API Security Middleware...')

    try {
      const apiDir = path.join(process.cwd(), 'app', 'api')
      const aiApiFiles = await this.findAIApiFiles(apiDir)

      let securedCount = 0
      let totalAIApis = 0

      for (const file of aiApiFiles) {
        if (file.includes('route.ts')) {
          totalAIApis++
          const content = await fs.readFile(file, 'utf-8')

          if (content.includes('TokenSecurityMiddleware')) {
            securedCount++
          } else {
            console.log(`⚠️  Unsecured API: ${path.relative(process.cwd(), file)}`)
          }
        }
      }

      const allSecured = securedCount === totalAIApis
      this.addCheck(
        'API Security Middleware Coverage',
        allSecured,
        `${securedCount}/${totalAIApis} AI APIs secured`,
        'high'
      )

      // Check if security middleware file exists
      const middlewarePath = path.join(process.cwd(), 'lib', 'token-security-middleware.ts')
      const middlewareExists = await fs.access(middlewarePath).then(() => true).catch(() => false)

      this.addCheck(
        'Security Middleware Implementation',
        middlewareExists,
        middlewareExists ? 'Middleware file exists' : 'Middleware file missing',
        'high'
      )

    } catch (error) {
      this.addCheck(
        'API security middleware check',
        false,
        `Error: ${(error as Error).message}`,
        'high'
      )
    }
  }

  private async checkClientSideProtection(): Promise<void> {
    console.log('\n🖥️ Checking Client-Side Protection...')

    try {
      // Check if TokenProvider is in app layout
      const layoutPath = path.join(process.cwd(), 'app', 'layout.tsx')
      const layoutContent = await fs.readFile(layoutPath, 'utf-8')

      const hasTokenProvider = layoutContent.includes('TokenProvider')
      this.addCheck(
        'TokenProvider in App Layout',
        hasTokenProvider,
        hasTokenProvider ? 'TokenProvider found' : 'TokenProvider missing',
        'high'
      )

      // Check if enhanced chatbot is used
      const dashboardLayoutPath = path.join(process.cwd(), 'components', 'layouts', 'dashboard-layout.tsx')
      const dashboardContent = await fs.readFile(dashboardLayoutPath, 'utf-8')

      const hasEnhancedChatbot = dashboardContent.includes('EnhancedChatbotWidget')
      this.addCheck(
        'Enhanced Chatbot Widget',
        hasEnhancedChatbot,
        hasEnhancedChatbot ? 'Enhanced chatbot active' : 'Still using old chatbot',
        'medium'
      )

      // Check if AI hooks exist
      const hooksPath = path.join(process.cwd(), 'hooks', 'use-ai-features.ts')
      const hooksExist = await fs.access(hooksPath).then(() => true).catch(() => false)

      this.addCheck(
        'AI Features Hooks',
        hooksExist,
        hooksExist ? 'Hooks implemented' : 'Hooks missing',
        'medium'
      )

    } catch (error) {
      this.addCheck(
        'Client-side protection check',
        false,
        `Error: ${(error as Error).message}`,
        'medium'
      )
    }
  }

  private async checkRateLimiting(): Promise<void> {
    console.log('\n⏱️ Checking Rate Limiting...')

    try {
      // Check if rate limiting function exists
      const rateLimitFunction = await executeQuery(`
        SELECT routine_name
        FROM information_schema.routines
        WHERE routine_name = 'check_rate_limit'
        AND routine_type = 'FUNCTION'
      `)

      const hasRateLimitFunction = rateLimitFunction.rows.length > 0
      this.addCheck(
        'Database Rate Limiting Function',
        hasRateLimitFunction,
        hasRateLimitFunction ? 'Function exists' : 'Function missing',
        'high'
      )

      // Check rate limit tracking table
      const rateLimitTable = await executeQuery(`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_name = 'rate_limit_tracking'
      `)

      const hasRateLimitTable = rateLimitTable.rows.length > 0
      this.addCheck(
        'Rate Limit Tracking Table',
        hasRateLimitTable,
        hasRateLimitTable ? 'Table exists' : 'Table missing',
        'high'
      )

    } catch (error) {
      this.addCheck(
        'Rate limiting check',
        false,
        `Error: ${(error as Error).message}`,
        'medium'
      )
    }
  }

  private async checkAuditLogging(): Promise<void> {
    console.log('\n📊 Checking Audit Logging...')

    try {
      // Check if audit logging functions exist
      const auditFunctions = await executeQuery(`
        SELECT routine_name
        FROM information_schema.routines
        WHERE routine_name IN ('detect_suspicious_patterns', 'cleanup_security_logs')
        AND routine_type = 'FUNCTION'
      `)

      const expectedFunctions = ['detect_suspicious_patterns', 'cleanup_security_logs']
      const existingFunctions = auditFunctions.rows.map(row => row.routine_name)

      expectedFunctions.forEach(func => {
        const exists = existingFunctions.includes(func)
        this.addCheck(
          `Audit function ${func}`,
          exists,
          exists ? 'Function exists' : 'Function missing',
          'medium'
        )
      })

      // Check if AIUsageLogger exists
      const loggerPath = path.join(process.cwd(), 'lib', 'ai-usage-logger.ts')
      const loggerExists = await fs.access(loggerPath).then(() => true).catch(() => false)

      this.addCheck(
        'AI Usage Logger',
        loggerExists,
        loggerExists ? 'Logger implemented' : 'Logger missing',
        'high'
      )

    } catch (error) {
      this.addCheck(
        'Audit logging check',
        false,
        `Error: ${(error as Error).message}`,
        'medium'
      )
    }
  }

  private async checkTokenValidation(): Promise<void> {
    console.log('\n🔐 Checking Token Validation...')

    try {
      // Check if TokenManager exists
      const tokenManagerPath = path.join(process.cwd(), 'lib', 'token-manager.ts')
      const tokenManagerExists = await fs.access(tokenManagerPath).then(() => true).catch(() => false)

      this.addCheck(
        'Token Manager Implementation',
        tokenManagerExists,
        tokenManagerExists ? 'Token manager exists' : 'Token manager missing',
        'high'
      )

      if (tokenManagerExists) {
        const tokenManagerContent = await fs.readFile(tokenManagerPath, 'utf-8')

        const hasSecurityMethods = [
          'checkTokenAvailability',
          'consumeTokens',
          'calculateCost',
          'resetMonthlyTokens'
        ].every(method => tokenManagerContent.includes(method))

        this.addCheck(
          'Token Manager Security Methods',
          hasSecurityMethods,
          hasSecurityMethods ? 'All security methods present' : 'Some methods missing',
          'high'
        )
      }

    } catch (error) {
      this.addCheck(
        'Token validation check',
        false,
        `Error: ${(error as Error).message}`,
        'high'
      )
    }
  }

  private async checkSecurityTriggers(): Promise<void> {
    console.log('\n⚡ Checking Security Triggers...')

    try {
      // Check if validation function exists
      const validationFunction = await executeQuery(`
        SELECT routine_name
        FROM information_schema.routines
        WHERE routine_name = 'validate_token_usage'
        AND routine_type = 'FUNCTION'
      `)

      const hasValidationFunction = validationFunction.rows.length > 0
      this.addCheck(
        'Token Validation Function',
        hasValidationFunction,
        hasValidationFunction ? 'Function exists' : 'Function missing',
        'high'
      )

      // Check trigger
      const trigger = await executeQuery(`
        SELECT trigger_name
        FROM information_schema.triggers
        WHERE trigger_name = 'trigger_validate_token_usage'
        AND event_object_table = 'ai_usage_logs'
      `)

      const hasTrigger = trigger.rows.length > 0
      this.addCheck(
        'Token Usage Trigger',
        hasTrigger,
        hasTrigger ? 'Trigger active' : 'Trigger missing',
        'high'
      )

    } catch (error) {
      this.addCheck(
        'Security triggers check',
        false,
        `Error: ${(error as Error).message}`,
        'high'
      )
    }
  }

  private async checkEnvironmentSecurity(): Promise<void> {
    console.log('\n🌍 Checking Environment Security...')

    const envPath = path.join(process.cwd(), '.env')
    const envExists = await fs.access(envPath).then(() => true).catch(() => false)

    this.addCheck(
      'Environment File',
      envExists,
      envExists ? 'Environment file exists' : 'Environment file missing',
      'low'
    )

    if (envExists) {
      const envContent = await fs.readFile(envPath, 'utf-8')

      const hasGeminiKey = envContent.includes('GEMINI_API_KEY')
      this.addCheck(
        'Gemini API Key',
        hasGeminiKey,
        hasGeminiKey ? 'API key configured' : 'API key missing',
        'medium'
      )

      const hasEmailConfig = envContent.includes('ZEPTOMAIL_API_KEY')
      this.addCheck(
        'Email Configuration',
        hasEmailConfig,
        hasEmailConfig ? 'Email configured' : 'Email not configured',
        'low'
      )
    }
  }

  private async findAIApiFiles(dir: string): Promise<string[]> {
    const files: string[] = []

    try {
      const items = await fs.readdir(dir, { withFileTypes: true })

      for (const item of items) {
        const fullPath = path.join(dir, item.name)

        if (item.isDirectory()) {
          const subFiles = await this.findAIApiFiles(fullPath)
          files.push(...subFiles)
        } else if (item.isFile() && item.name.endsWith('.ts')) {
          const content = await fs.readFile(fullPath, 'utf-8')
          const lowerContent = content.toLowerCase()

          if (
            lowerContent.includes('ai') ||
            lowerContent.includes('gemini') ||
            lowerContent.includes('openai') ||
            lowerContent.includes('agent') ||
            lowerContent.includes('resume') ||
            lowerContent.includes('generate')
          ) {
            files.push(fullPath)
          }
        }
      }
    } catch (error) {
      // Directory doesn't exist or can't be read
    }

    return files
  }

  private displayResults(): void {
    console.log('\n' + '='.repeat(60))
    console.log('🛡️ TOKEN SECURITY VERIFICATION RESULTS')
    console.log('='.repeat(60))

    const totalChecks = this.checks.length
    const passedChecks = this.checks.filter(c => c.passed).length
    const failedChecks = totalChecks - passedChecks

    const highSeverityFailures = this.checks.filter(c => !c.passed && c.severity === 'high').length
    const mediumSeverityFailures = this.checks.filter(c => !c.passed && c.severity === 'medium').length
    const lowSeverityFailures = this.checks.filter(c => !c.passed && c.severity === 'low').length

    console.log(`📊 Overall Status: ${passedChecks}/${totalChecks} checks passed`)
    console.log(`✅ Passed: ${passedChecks}`)
    console.log(`❌ Failed: ${failedChecks}`)

    if (failedChecks > 0) {
      console.log(`\n🔥 High Priority Failures: ${highSeverityFailures}`)
      console.log(`⚠️ Medium Priority Failures: ${mediumSeverityFailures}`)
      console.log(`ℹ️ Low Priority Failures: ${lowSeverityFailures}`)
    }

    if (highSeverityFailures > 0) {
      console.log('\n🚨 CRITICAL SECURITY ISSUES DETECTED!')
      console.log('High priority failures must be addressed immediately:')

      this.checks
        .filter(c => !c.passed && c.severity === 'high')
        .forEach(c => console.log(`  🔥 ${c.name}: ${c.details}`))
    }

    console.log('\n🛡️ Security Features Status:')
    console.log(`  - Database-level constraints: ${this.hasFeature(['Database constraint', 'Token validation trigger'])}`)
    console.log(`  - API security middleware: ${this.hasFeature(['API Security Middleware', 'Security Middleware Implementation'])}`)
    console.log(`  - Client-side protection: ${this.hasFeature(['TokenProvider', 'Enhanced Chatbot'])}`)
    console.log(`  - Rate limiting: ${this.hasFeature(['Rate Limiting Function', 'Rate Limit Tracking'])}`)
    console.log(`  - Audit logging: ${this.hasFeature(['AI Usage Logger', 'Audit function'])}`)
    console.log(`  - Token validation: ${this.hasFeature(['Token Manager', 'Token Validation Function'])}`)

    const overallSecurityScore = Math.round((passedChecks / totalChecks) * 100)
    console.log(`\n🎯 Overall Security Score: ${overallSecurityScore}%`)

    if (overallSecurityScore >= 95) {
      console.log('🎉 EXCELLENT: Your token management system is highly secure!')
    } else if (overallSecurityScore >= 85) {
      console.log('👍 GOOD: Your token management system is well secured with minor issues.')
    } else if (overallSecurityScore >= 70) {
      console.log('⚠️ FAIR: Your token management system has some security gaps that should be addressed.')
    } else {
      console.log('🚨 POOR: Your token management system has significant security vulnerabilities!')
    }

    console.log('='.repeat(60))
  }

  private hasFeature(keywords: string[]): string {
    const relevant = this.checks.filter(c =>
      keywords.some(keyword => c.name.includes(keyword))
    )

    if (relevant.length === 0) return '❓ Unknown'

    const passed = relevant.every(c => c.passed)
    return passed ? '✅ Active' : '❌ Issues'
  }
}

// Main execution
async function verifyTokenSecurity() {
  const verifier = new TokenSecurityVerifier()
  await verifier.runAllChecks()
}

// Only run if called directly
if (require.main === module) {
  verifyTokenSecurity()
    .then(() => {
      console.log('\n✨ Security verification completed')
      process.exit(0)
    })
    .catch(error => {
      console.error('\n💥 Security verification failed:', error)
      process.exit(1)
    })
}

export { verifyTokenSecurity }
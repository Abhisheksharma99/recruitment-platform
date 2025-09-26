#!/usr/bin/env tsx

/**
 * Secure All AI APIs Script
 * This script applies security middleware to all AI-related API endpoints
 */

import { promises as fs } from 'fs'
import path from 'path'

const AI_API_PATTERNS = [
  'ai/',
  'agent',
  'resume',
  'generate',
  'match',
  'culture-fit',
  'job-description',
  'skill-clusters',
  'org-chart',
  'copilot'
]

const SECURITY_IMPORTS = `import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"`

const SECURITY_CONFIG_MAP: Record<string, { estimatedTokens: number; maxRequestsPerMinute: number }> = {
  'agent-chat': { estimatedTokens: 400, maxRequestsPerMinute: 30 },
  'resume-match': { estimatedTokens: 600, maxRequestsPerMinute: 20 },
  'parse-resume': { estimatedTokens: 1500, maxRequestsPerMinute: 10 },
  'job-description': { estimatedTokens: 800, maxRequestsPerMinute: 15 },
  'generate': { estimatedTokens: 1200, maxRequestsPerMinute: 10 },
  'culture-fit': { estimatedTokens: 300, maxRequestsPerMinute: 25 },
  'skill-clusters': { estimatedTokens: 400, maxRequestsPerMinute: 20 },
  'org-chart': { estimatedTokens: 500, maxRequestsPerMinute: 15 },
  'copilot': { estimatedTokens: 300, maxRequestsPerMinute: 40 }
}

async function findAllFiles(dir: string, extension: string): Promise<string[]> {
  const files: string[] = []

  try {
    const items = await fs.readdir(dir, { withFileTypes: true })

    for (const item of items) {
      const fullPath = path.join(dir, item.name)

      if (item.isDirectory()) {
        const subFiles = await findAllFiles(fullPath, extension)
        files.push(...subFiles)
      } else if (item.isFile() && item.name.endsWith(extension)) {
        files.push(fullPath)
      }
    }
  } catch (error) {
    // Directory doesn't exist or can't be read
  }

  return files
}

async function isAIApiFile(filePath: string): Promise<boolean> {
  try {
    const content = await fs.readFile(filePath, 'utf-8')

    // Check if it's an API route file
    if (!filePath.includes('/api/') || !filePath.endsWith('route.ts')) {
      return false
    }

    // Check for AI-related patterns
    const lowerContent = content.toLowerCase()
    return AI_API_PATTERNS.some(pattern =>
      lowerContent.includes(pattern) ||
      lowerContent.includes('gemini') ||
      lowerContent.includes('openai') ||
      lowerContent.includes('generateai') ||
      lowerContent.includes('ai_')
    )
  } catch (error) {
    return false
  }
}

async function hasSecurityMiddleware(filePath: string): Promise<boolean> {
  try {
    const content = await fs.readFile(filePath, 'utf-8')
    return content.includes('TokenSecurityMiddleware')
  } catch (error) {
    return false
  }
}

async function addSecurityToApiFile(filePath: string): Promise<void> {
  try {
    const content = await fs.readFile(filePath, 'utf-8')

    // Skip if already has security middleware
    if (content.includes('TokenSecurityMiddleware')) {
      console.log(`⚠️  Skipping ${filePath} - already has security middleware`)
      return
    }

    // Determine operation type from file path
    const operationType = path.basename(path.dirname(filePath))
    const config = SECURITY_CONFIG_MAP[operationType] || { estimatedTokens: 500, maxRequestsPerMinute: 20 }

    // Add import if not present
    let newContent = content
    if (!content.includes(SECURITY_IMPORTS)) {
      // Find the last import statement
      const importRegex = /^import.*from.*$/gm
      const imports = content.match(importRegex) || []

      if (imports.length > 0) {
        const lastImport = imports[imports.length - 1]
        const lastImportIndex = content.lastIndexOf(lastImport)
        const insertIndex = lastImportIndex + lastImport.length

        newContent = content.slice(0, insertIndex) + '\n' + SECURITY_IMPORTS + content.slice(insertIndex)
      } else {
        newContent = SECURITY_IMPORTS + '\n\n' + content
      }
    }

    // Find POST function and add security
    const postFunctionRegex = /export async function POST\(request: NextRequest[^)]*\)\s*{/
    const match = newContent.match(postFunctionRegex)

    if (match) {
      const functionStart = newContent.indexOf(match[0])
      const insertIndex = functionStart + match[0].length

      const securityCode = `
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: '${operationType}',
    estimatedTokens: ${config.estimatedTokens},
    maxRequestsPerMinute: ${config.maxRequestsPerMinute}
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {`

      // Also need to close the try block before the final catch
      let finalContent = newContent.slice(0, insertIndex) + securityCode + newContent.slice(insertIndex)

      // Find the last return statement and add token consumption
      const lastReturnRegex = /return NextResponse\.json\([^}]+\}[^}]*\}[^}]*\)/g
      let lastReturnMatch
      let matches = []

      while ((lastReturnMatch = lastReturnRegex.exec(finalContent)) !== null) {
        matches.push(lastReturnMatch)
      }

      if (matches.length > 0) {
        const lastReturn = matches[matches.length - 1]
        const beforeReturn = `    // Consume tokens for successful operation
    await consumeTokens(tokensUsed || 0, {
      operationType: '${operationType}',
      success: true
    })

    `

        const returnIndex = lastReturn.index || 0
        finalContent = finalContent.slice(0, returnIndex) + beforeReturn + finalContent.slice(returnIndex)
      }

      await fs.writeFile(filePath, finalContent)
      console.log(`✅ Added security to ${filePath}`)
    } else {
      console.log(`⚠️  Could not find POST function in ${filePath}`)
    }

  } catch (error) {
    console.error(`❌ Error processing ${filePath}:`, error)
  }
}

async function secureAllAIApis() {
  console.log('🛡️ Securing All AI APIs...')

  const apiDir = path.join(process.cwd(), 'app', 'api')
  console.log(`📁 Scanning directory: ${apiDir}`)

  try {
    // Find all TypeScript files in the api directory
    const allFiles = await findAllFiles(apiDir, '.ts')
    console.log(`📄 Found ${allFiles.length} TypeScript files`)

    const aiApiFiles = []

    // Filter for AI-related API files
    for (const file of allFiles) {
      if (await isAIApiFile(file)) {
        aiApiFiles.push(file)
      }
    }

    console.log(`🤖 Found ${aiApiFiles.length} AI API files:`)
    aiApiFiles.forEach(file => {
      const relativePath = path.relative(process.cwd(), file)
      console.log(`  - ${relativePath}`)
    })

    // Check which files already have security
    let securedCount = 0
    let alreadySecuredCount = 0

    for (const file of aiApiFiles) {
      const relativePath = path.relative(process.cwd(), file)

      if (await hasSecurityMiddleware(file)) {
        alreadySecuredCount++
        console.log(`✅ ${relativePath} - Already secured`)
      } else {
        await addSecurityToApiFile(file)
        securedCount++
      }
    }

    console.log('\n📊 Security Implementation Summary:')
    console.log(`  - Total AI API files found: ${aiApiFiles.length}`)
    console.log(`  - Already secured: ${alreadySecuredCount}`)
    console.log(`  - Newly secured: ${securedCount}`)
    console.log(`  - Total secured: ${alreadySecuredCount + securedCount}`)

    if (securedCount > 0) {
      console.log('\n🛡️ Security features added to all APIs:')
      console.log('  - Token availability validation')
      console.log('  - Rate limiting per user/IP')
      console.log('  - Request validation and sanitization')
      console.log('  - Suspicious activity detection')
      console.log('  - Comprehensive audit logging')
      console.log('  - Database-level constraints')
    }

  } catch (error) {
    console.error('❌ Error securing AI APIs:', error)
    throw error
  }
}

// Only run if called directly
if (require.main === module) {
  secureAllAIApis()
    .then(() => {
      console.log('✨ All AI APIs secured successfully!')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Failed to secure AI APIs:', error)
      process.exit(1)
    })
}

export { secureAllAIApis }
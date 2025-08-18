import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import { GoogleGenerativeAI } from "@google/generative-ai"

interface JobGenerationRequest {
  title: string
  department: string
  location?: string
  type?: string
  salary?: string
  companyInfo?: string
  additionalRequirements?: string
}

interface TokenUsage {
  operation: string
  tokensUsed: number
  timestamp: string
  details: Record<string, any>
}

// Optimized prompt for job description generation
function createJobDescriptionPrompt(jobData: JobGenerationRequest) {
  return `Generate a professional job description for the following role:

Job Title: ${jobData.title}
Department: ${jobData.department}
Location: ${jobData.location || 'Not specified'}
Type: ${jobData.type || 'Full-time'}
Salary: ${jobData.salary || 'Competitive'}
Company Info: ${jobData.companyInfo || 'Dynamic growing company'}
Additional Requirements: ${jobData.additionalRequirements || 'None specified'}

Return JSON only:
{
  "jobDescription": "Comprehensive job description (2-3 paragraphs)",
  "requirements": [
    "Required skill/qualification 1",
    "Required skill/qualification 2", 
    "Required skill/qualification 3",
    "Required skill/qualification 4",
    "Required skill/qualification 5"
  ],
  "responsibilities": [
    "Key responsibility 1",
    "Key responsibility 2",
    "Key responsibility 3",
    "Key responsibility 4"
  ],
  "preferredQualifications": [
    "Preferred qualification 1",
    "Preferred qualification 2",
    "Preferred qualification 3"
  ]
}`
}

async function updateTenantTokenUsage(tenantId: string, tokensUsed: number, operation: string, details: Record<string, any>) {
  try {
    // Get current token data
    const result = await executeQuery(
      `SELECT ai_tokens FROM tenants WHERE id = $1`,
      [tenantId]
    )

    if (result.rows.length === 0) {
      throw new Error('Tenant not found')
    }

    const currentTokenData = result.rows[0].ai_tokens || {
      monthly_limit: 50000,
      used_this_month: 0,
      reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
      usage_history: []
    }

    // Check if we need to reset monthly usage
    const resetDate = new Date(currentTokenData.reset_date)
    const now = new Date()
    
    if (now >= resetDate) {
      // Reset monthly usage and set new reset date
      currentTokenData.used_this_month = 0
      currentTokenData.reset_date = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()
      currentTokenData.usage_history = currentTokenData.usage_history.slice(-50) // Keep last 50 entries
    }

    // Add token usage
    const newUsage: TokenUsage = {
      operation,
      tokensUsed,
      timestamp: new Date().toISOString(),
      details
    }

    currentTokenData.used_this_month += tokensUsed
    currentTokenData.usage_history = [...(currentTokenData.usage_history || []), newUsage].slice(-100) // Keep last 100 entries

    // Update database
    await executeQuery(
      `UPDATE tenants SET ai_tokens = $1 WHERE id = $2`,
      [JSON.stringify(currentTokenData), tenantId]
    )

    return {
      success: true,
      remainingTokens: currentTokenData.monthly_limit - currentTokenData.used_this_month,
      usedThisMonth: currentTokenData.used_this_month,
      monthlyLimit: currentTokenData.monthly_limit
    }
  } catch (error) {
    console.error('Error updating tenant token usage:', error)
    throw error
  }
}

async function getTenantTokenInfo(tenantId: string) {
  try {
    const result = await executeQuery(
      `SELECT ai_tokens FROM tenants WHERE id = $1`,
      [tenantId]
    )

    if (result.rows.length === 0) {
      throw new Error('Tenant not found')
    }

    const tokenData = result.rows[0].ai_tokens || {
      monthly_limit: 50000,
      used_this_month: 0,
      reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
      usage_history: []
    }

    // Check if we need to reset monthly usage
    const resetDate = new Date(tokenData.reset_date)
    const now = new Date()
    
    if (now >= resetDate) {
      tokenData.used_this_month = 0
      tokenData.reset_date = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()
    }

    return {
      remainingTokens: tokenData.monthly_limit - tokenData.used_this_month,
      usedThisMonth: tokenData.used_this_month,
      monthlyLimit: tokenData.monthly_limit,
      resetDate: tokenData.reset_date
    }
  } catch (error) {
    console.error('Error getting tenant token info:', error)
    return {
      remainingTokens: 0,
      usedThisMonth: 0,
      monthlyLimit: 50000,
      resetDate: new Date().toISOString()
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized or no tenant" }, { status: 401 })
    }

    const jobData: JobGenerationRequest = await request.json()

    if (!jobData.title || !jobData.department) {
      return NextResponse.json({ 
        error: "Job title and department are required" 
      }, { status: 400 })
    }

    // Check tenant token balance first
    const tokenInfo = await getTenantTokenInfo(user.tenantId)
    
    if (tokenInfo.remainingTokens <= 0) {
      return NextResponse.json({ 
        error: "No AI tokens remaining. Please contact support to upgrade your plan or wait for monthly reset.",
        tokenInfo,
        resetDate: tokenInfo.resetDate
      }, { status: 402 })
    }
    
    if (tokenInfo.remainingTokens < 100) { // Minimum tokens needed for job description generation
      return NextResponse.json({ 
        error: "Insufficient tokens for job description generation (minimum 100 tokens required). Please contact support to upgrade your plan.",
        tokenInfo,
        resetDate: tokenInfo.resetDate
      }, { status: 402 })
    }

    const startTime = Date.now()

    // Initialize Gemini AI
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.0-flash-exp",
      generationConfig: {
        temperature: 0.7, // Some creativity for job descriptions
        topP: 0.95,
        topK: 20,
        maxOutputTokens: 1024,
      }
    })

    const prompt = createJobDescriptionPrompt(jobData)
    
    // Generate content
    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()

    // Estimate tokens used (rough calculation: ~4 chars per token)
    const promptTokens = Math.ceil(prompt.length / 4)
    const responseTokens = Math.ceil(text.length / 4)
    const totalTokensUsed = promptTokens + responseTokens

    // Parse response
    let jsonText = text.trim()
    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '')
    } else if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '')
    }

    const generatedContent = JSON.parse(jsonText)

    // Double-check we have enough tokens before deduction
    if (totalTokensUsed > tokenInfo.remainingTokens) {
      return NextResponse.json({ 
        error: "Estimated token usage exceeds available tokens. Operation cancelled.",
        estimatedTokens: totalTokensUsed,
        availableTokens: tokenInfo.remainingTokens
      }, { status: 402 })
    }

    // Update tenant token usage
    const tokenUsageDetails = {
      jobTitle: jobData.title,
      department: jobData.department,
      promptTokens,
      responseTokens,
      processingTime: Date.now() - startTime
    }

    const tokenUpdateResult = await updateTenantTokenUsage(
      user.tenantId,
      totalTokensUsed,
      'job_description_generation',
      tokenUsageDetails
    )

    // Verify the update was successful
    if (!tokenUpdateResult.success) {
      return NextResponse.json({ 
        error: "Failed to update token usage. Please try again." 
      }, { status: 500 })
    }

    // Validate and clean up the result
    const cleanedResult = {
      jobDescription: generatedContent.jobDescription || '',
      requirements: Array.isArray(generatedContent.requirements) ? 
        generatedContent.requirements.slice(0, 8) : [],
      responsibilities: Array.isArray(generatedContent.responsibilities) ? 
        generatedContent.responsibilities.slice(0, 6) : [],
      preferredQualifications: Array.isArray(generatedContent.preferredQualifications) ? 
        generatedContent.preferredQualifications.slice(0, 5) : []
    }

    return NextResponse.json({
      success: true,
      data: cleanedResult,
      tokensUsed: totalTokensUsed,
      processingTime: Date.now() - startTime,
      tokenInfo: {
        remainingTokens: tokenUpdateResult.remainingTokens,
        usedThisMonth: tokenUpdateResult.usedThisMonth,
        monthlyLimit: tokenUpdateResult.monthlyLimit
      }
    })

  } catch (error) {
    console.error("Job description generation error:", error)
    
    if (error instanceof SyntaxError) {
      return NextResponse.json({ 
        error: "Failed to parse AI response. Please try again." 
      }, { status: 500 })
    }
    
    return NextResponse.json({ 
      error: "Failed to generate job description. Please try again." 
    }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized or no tenant" }, { status: 401 })
    }

    const tokenInfo = await getTenantTokenInfo(user.tenantId)
    
    return NextResponse.json({
      success: true,
      tokenInfo
    })

  } catch (error) {
    console.error("Error getting token info:", error)
    return NextResponse.json({ 
      error: "Failed to get token information" 
    }, { status: 500 })
  }
}
import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import { GoogleGenerativeAI } from "@google/generative-ai"
import cloudinaryUploader from "@/lib/cloudinary-upload"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

interface TokenUsage {
  operation: string
  tokensUsed: number
  timestamp: string
  details: Record<string, any>
}

async function updateTenantTokenUsage(tenantId: string, tokensUsed: number, operation: string, details: Record<string, any>) {
  try {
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

    const resetDate = new Date(currentTokenData.reset_date)
    const now = new Date()
    
    if (now >= resetDate) {
      currentTokenData.used_this_month = 0
      currentTokenData.reset_date = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()
      currentTokenData.usage_history = currentTokenData.usage_history.slice(-50)
    }

    const newUsage: TokenUsage = {
      operation,
      tokensUsed,
      timestamp: new Date().toISOString(),
      details
    }

    currentTokenData.used_this_month += tokensUsed
    currentTokenData.usage_history = [...(currentTokenData.usage_history || []), newUsage].slice(-100)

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

async function fileToGenerativePart(file: File) {
  const buffer = await file.arrayBuffer()
  const base64Data = Buffer.from(buffer).toString('base64')
  
  let mimeType = file.type
  if (!mimeType || mimeType === 'application/octet-stream') {
    const fileName = file.name.toLowerCase()
    if (fileName.endsWith('.pdf')) {
      mimeType = 'application/pdf'
    } else if (fileName.endsWith('.docx')) {
      mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    } else if (fileName.endsWith('.doc')) {
      mimeType = 'application/msword'
    } else if (fileName.endsWith('.txt')) {
      mimeType = 'text/plain'
    }
  }
  
  return {
    inlineData: {
      data: base64Data,
      mimeType: mimeType,
    },
  }
}

function createResumeParsingPrompt() {
  return `Extract candidate information from this resume. Return JSON only:
{
  "name": "<full name>",
  "email": "<email address>",
  "phone": "<phone number>",
  "location": "<city, state/country>",
  "experience": <years of experience as number>,
  "skills": ["<skill1>", "<skill2>", ...],
  "summary": "<brief professional summary>",
  "education": "<highest education>",
  "linkedinUrl": "<linkedin URL if found>",
  "githubUrl": "<github URL if found>",
  "portfolioUrl": "<portfolio URL if found>"
}

Guidelines:
- Extract exact information from resume
- Experience should be total years as a number
- Skills should be specific technologies, tools, or expertise areas
- Use "Not specified" for missing fields except arrays (use empty array [])
- Estimate experience if exact years not stated
- Summary should be 1-2 sentences about the candidate's background`
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'resume_parsing',
    estimatedTokens: 1500, // Resume parsing typically uses 1500 tokens
    maxRequestsPerMinute: 10 // Limit to 10 resume uploads per minute
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    // Additional role check for resume parsing
    if (!['admin', 'super_admin'].includes(user.role)) {
      return NextResponse.json({
        error: "Unauthorized - Admin access required for resume parsing"
      }, { status: 403 })
    }

    const formData = await request.formData()
    const file = formData.get('resume') as File

    if (!file) {
      return NextResponse.json({
        error: "No resume file provided"
      }, { status: 400 })
    }

    // Enhanced file validation
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
    if (!allowedTypes.includes(file.type)) {
      await consumeTokens(0, {
        operationType: 'resume_parsing',
        success: false
      })

      return NextResponse.json({
        error: "Invalid file type. Only PDF, DOC, DOCX, and TXT files are allowed."
      }, { status: 400 })
    }

    // Enhanced file size validation (5MB for security)
    if (file.size > 5 * 1024 * 1024) {
      await consumeTokens(0, {
        operationType: 'resume_parsing',
        success: false
      })

      return NextResponse.json({
        error: "File too large. Maximum size is 5MB."
      }, { status: 400 })
    }

    // Validate file name for security
    const fileName = file.name
    if (!/^[a-zA-Z0-9._\-\s]+\.(pdf|doc|docx|txt)$/i.test(fileName)) {
      await consumeTokens(0, {
        operationType: 'resume_parsing',
        success: false
      })

      return NextResponse.json({
        error: "Invalid file name. Use only alphanumeric characters, spaces, dots, and dashes."
      }, { status: 400 })
    }
    
    // Estimate tokens needed for parsing (roughly 300-500 tokens per resume)
    const estimatedTokensNeeded = 500
    
    if (tokenInfo.remainingTokens < estimatedTokensNeeded) {
      return NextResponse.json({ 
        error: `Insufficient tokens for resume parsing. Estimated ${estimatedTokensNeeded} tokens needed, only ${tokenInfo.remainingTokens} remaining.`,
        tokenInfo,
        resetDate: tokenInfo.resetDate,
        estimatedTokensNeeded
      }, { status: 429 })
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.0-flash-exp",
      generationConfig: {
        temperature: 0,
        topP: 0.95,
        topK: 20,
        maxOutputTokens: 1024,
      }
    })

    const startTime = Date.now()
    let totalTokensUsed = 0

    // Convert file for AI processing
    const filePart = await fileToGenerativePart(file)
    const prompt = createResumeParsingPrompt()

    // Parse resume with AI
    const result = await model.generateContent([
      { text: prompt },
      filePart
    ])

    const response = await result.response
    const text = response.text()

    // Estimate tokens used
    const promptTokens = Math.ceil(prompt.length / 4)
    const responseTokens = Math.ceil(text.length / 4)
    const fileTokens = Math.ceil(file.size / 4)
    totalTokensUsed = promptTokens + responseTokens + Math.min(fileTokens, 1000)

    // Parse AI response
    let jsonText = text.trim()
    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '')
    } else if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '')
    }

    const parsedData = JSON.parse(jsonText)

    // Clean and validate the parsed data
    const candidateData = {
      name: parsedData.name || '',
      email: parsedData.email || '',
      phone: parsedData.phone || '',
      location: parsedData.location || '',
      experience: Math.max(0, Math.min(50, parseInt(parsedData.experience) || 0)),
      skills: Array.isArray(parsedData.skills) ? parsedData.skills.slice(0, 20) : [],
      summary: parsedData.summary || 'Professional candidate',
      education: parsedData.education || 'Not specified',
      linkedinUrl: parsedData.linkedinUrl || '',
      githubUrl: parsedData.githubUrl || '',
      portfolioUrl: parsedData.portfolioUrl || ''
    }

    // Upload resume to Cloudinary if parsing was successful
    let resumeUrl = ''
    if (candidateData.name && candidateData.email) {
      try {
        const buffer = Buffer.from(await file.arrayBuffer())
        const timestamp = Date.now()
        const ext = file.name.split('.').pop() || 'pdf'
        const filename = `${candidateData.name.replace(/\s+/g, '_')}_${timestamp}.${ext}`
        
        const uploadResult = await cloudinaryUploader.uploadResume(buffer, filename)
        resumeUrl = uploadResult.url
      } catch (uploadError) {
        console.error('Failed to upload resume to Cloudinary:', uploadError)
        // Continue without resume URL - it's not critical for parsing
      }
    }

    // Update token usage
    const tokenUsageDetails = {
      fileName: file.name,
      fileSize: file.size,
      processingTime: (Date.now() - startTime) / 1000,
      candidateName: candidateData.name
    }

    try {
      await updateTenantTokenUsage(
        user.tenantId!,
        totalTokensUsed,
        'resume_parsing',
        tokenUsageDetails
      )
    } catch (tokenError) {
      console.error('Error updating token usage:', tokenError)
    }

    const processingTime = (Date.now() - startTime) / 1000

    return NextResponse.json({
      success: true,
      data: {
        ...candidateData,
        resumeUrl
      },
      metadata: {
        processingTime,
        tokensUsed: totalTokensUsed,
        fileSize: file.size,
        fileName: file.name
      }
    })

  } catch (error) {
    console.error("Resume parsing error:", error)
    
    if (error instanceof SyntaxError) {
      return NextResponse.json({
        error: "Failed to parse AI response. Please try again."
      }, { status: 400 })
    }

    return NextResponse.json({
      error: error instanceof Error ? error.message : "Resume parsing failed. Please try again."
    }, { status: 500 })
  }
}

export const maxDuration = 60
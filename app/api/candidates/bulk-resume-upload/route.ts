import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import OpenAI from "openai"
import pdfParse from "pdf-parse"
import mammoth from "mammoth"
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

// Retry with exponential backoff for rate limiting and service errors
async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000,
  errorInfo?: { fileName: string }
): Promise<{ success: boolean; data?: T; error?: string; errorType?: string; retries?: number }> {
  let lastError: any = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await operation()
      return { success: true, data: result, retries: attempt }
    } catch (error: any) {
      lastError = error

      // Check for specific error types
      const errorMessage = error?.message || error?.toString() || ''
      const is429 = errorMessage.includes('429') || errorMessage.includes('quota') || errorMessage.includes('rate limit')
      const is503 = errorMessage.includes('503') || errorMessage.includes('overloaded') || errorMessage.includes('unavailable')
      const is400 = errorMessage.includes('400') || errorMessage.includes('unsupported')

      console.log(`Attempt ${attempt + 1}/${maxRetries + 1} failed for ${errorInfo?.fileName || 'file'}: ${errorMessage}`)

      // Don't retry for client errors (400) - these won't succeed
      if (is400) {
        return {
          success: false,
          error: errorMessage.includes('MIME')
            ? 'Unsupported file format. Please convert DOCX files to PDF and try again.'
            : errorMessage,
          errorType: 'unsupported_format'
        }
      }

      // If it's the last attempt, give up
      if (attempt === maxRetries) {
        const errorType = is429 ? 'rate_limit' : is503 ? 'service_unavailable' : 'parse_error'
        return {
          success: false,
          error: is429
            ? 'Gemini API rate limit exceeded. Please try again later or upgrade your plan.'
            : is503
            ? 'Gemini API is temporarily overloaded. Please try again in a few minutes.'
            : errorMessage,
          errorType,
          retries: attempt
        }
      }

      // Calculate delay with exponential backoff
      // For rate limits (429), wait longer
      const delayMultiplier = is429 ? 3 : is503 ? 2 : 1
      const delay = baseDelay * Math.pow(2, attempt) * delayMultiplier

      console.log(`Waiting ${delay}ms before retry ${attempt + 1}...`)
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }

  return {
    success: false,
    error: lastError?.message || 'Operation failed after retries',
    errorType: 'unknown',
    retries: maxRetries
  }
}

// AI Model Configuration - Priority order for cost optimization
const AI_MODELS = {
  // TIER 1: Groq (Free/cheap, fast, best option)
  GROQ_PRIMARY: 'meta-llama/llama-4-maverick-17b-128e-instruct',
  // TIER 2: Google Gemini (Free tier available, good quality)
  GEMINI_FLASH: 'gemini-2.5-flash',
  GEMINI_PRO: 'gemini-2.5-pro',
  // TIER 3: OpenAI GPT-4o-mini (Paid, use only as last resort)
  OPENAI_FALLBACK: 'gpt-4o-mini'
} as const

function createBulkResumeParsingPrompt(fileName: string) {
  return `You are an expert resume parser for recruitment. Extract comprehensive information from this resume (${fileName}) and return ONLY a valid JSON object.

Return this EXACT JSON structure with ALL fields:
{
  "name": "candidate full name",
  "email": "email@example.com",
  "phone": "phone number with country code",
  "currentLocation": "current city, country",
  "experience": 5,
  "skills": ["skill1", "skill2", "skill3"],
  "education": "highest degree and institution",
  "linkedinUrl": "linkedin profile URL",
  "githubUrl": "github profile URL",
  "portfolioUrl": "portfolio website URL",
  "currentCompany": "current employer name",
  "currentDesignation": "current job title",
  "totalExperienceYears": 5.5,
  "relevantExperienceYears": 3.5,
  "currentCtc": 75000,
  "currentCtcCurrency": "USD",
  "expectedCtc": 90000,
  "expectedCtcCurrency": "USD",
  "salaryNegotiable": true,
  "noticePeriod": 30,
  "noticePeriodNegotiable": false,
  "earliestJoiningDate": "2026-02-01",
  "highestEducation": "Bachelor's in Computer Science",
  "specialization": "Software Engineering",
  "workModePreference": "hybrid",
  "preferredLocations": ["San Francisco", "New York"],
  "willingToRelocate": true,
  "workAuthorization": "US Citizen",
  "visaStatus": "H1B",
  "requiresSponsorship": false,
  "source": "LinkedIn",
  "referralName": "",
  "availabilityForInterview": "Available with 1 week notice",
  "summary": "Brief professional summary from resume"
}

EXTRACTION RULES:
- Extract ALL available information from the resume
- For experience: Calculate total years from work history (can be decimal like 5.5)
- For currentCtc/expectedCtc: Extract salary numbers only (no currency symbols)
- For currency: Use currency mentioned in resume or default to "USD"
- For salaryNegotiable: true if mentioned as "negotiable" or similar
- For noticePeriod: Extract in days (e.g., 30, 60, 90), default to 30 if not mentioned
- For noticePeriodNegotiable: true if notice period is mentioned as negotiable
- For earliestJoiningDate: Extract or calculate based on notice period (format: YYYY-MM-DD)
- For skills: Extract ALL technical and professional skills mentioned
- For workModePreference: Look for keywords like "remote", "hybrid", "onsite" - default to "hybrid"
- For preferredLocations: Extract from "preferred location" or "willing to work in" sections
- For willingToRelocate: true if mentioned, false otherwise
- For workAuthorization: Extract work authorization status (US Citizen, Green Card, H1B, OPT, etc.)
- For visaStatus: Current visa status if mentioned
- For requiresSponsorship: true if candidate needs visa sponsorship
- For source: Where the resume came from (LinkedIn, Referral, Direct, etc.) - use "Direct Upload" as default
- For referralName: Name of person who referred if mentioned
- For availabilityForInterview: When candidate is available for interviews
- For currentLocation: Current city and country where candidate is located
- For summary: Extract professional summary or objective (2-3 sentences max)
- Use empty string "" for missing text fields
- Use empty array [] for missing array fields
- Use 0 for missing numeric fields
- Use null for truly unavailable optional fields
- Use false for missing boolean fields

CRITICAL REQUIREMENTS:
- Return ONLY the JSON object, no markdown, no explanations, no extra text
- Ensure all JSON is valid and properly escaped
- Do not truncate the response - include complete JSON
- Be thorough and extract maximum information from the resume`
}

// Extract text from PDF files
async function extractTextFromPDF(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const data = await pdfParse(Buffer.from(buffer))
  return data.text
}

// Extract text from DOCX files using mammoth library
async function extractTextFromDOCX(file: File): Promise<string> {
  try {
    const buffer = await file.arrayBuffer()
    const result = await mammoth.extractRawText({ arrayBuffer: buffer })
    return result.value || ''
  } catch (error) {
    console.error(`Error extracting text from DOCX using mammoth:`, error)
    // Fallback: try basic extraction
    const buffer = await file.arrayBuffer()
    const text = Buffer.from(buffer).toString('utf-8').replace(/[^\x20-\x7E\n]/g, '')
    return text
  }
}

// Extract text from any supported file format
async function extractTextFromFile(file: File, fileName: string): Promise<string> {
  const fileNameLower = fileName.toLowerCase()

  if (fileNameLower.endsWith('.pdf')) {
    return await extractTextFromPDF(file)
  } else if (fileNameLower.endsWith('.docx') || fileNameLower.endsWith('.doc')) {
    return await extractTextFromDOCX(file)
  } else if (fileNameLower.endsWith('.txt')) {
    const buffer = await file.arrayBuffer()
    return Buffer.from(buffer).toString('utf-8')
  } else {
    throw new Error('Unsupported file format')
  }
}

// Parse resume with Groq (TIER 1 - Free/cheap, fast) with rate limit handling
async function parseResumeWithGroq(file: File, fileName: string, retryCount: number = 0): Promise<string> {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('Groq API key not configured')
  }

  try {
    const extractedText = await extractTextFromFile(file, fileName)
    const prompt = createBulkResumeParsingPrompt(fileName)

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: AI_MODELS.GROQ_PRIMARY,
        messages: [
          {
            role: 'system',
            content: 'You are an expert resume parser. Extract information from the resume text and return ONLY valid JSON, no markdown, no explanations.'
          },
          {
            role: 'user',
            content: `${prompt}\n\nResume Text:\n${extractedText}`
          }
        ],
        temperature: 0,
        max_tokens: 2000
      })
    })

    // Handle rate limiting with exponential backoff
    if (response.status === 429) {
      const retryAfter = parseInt(response.headers.get('retry-after') || '5', 10)
      const backoffDelay = Math.min(retryAfter * 1000, 30000) // Max 30s backoff
      console.warn(`⏳ Groq rate limited. Backing off for ${backoffDelay}ms (attempt ${retryCount + 1})`)
      
      if (retryCount < 2) {
        await new Promise(resolve => setTimeout(resolve, backoffDelay))
        return parseResumeWithGroq(file, fileName, retryCount + 1)
      }
      
      throw new Error(`Groq API rate limit: ${retryAfter}s wait required`)
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(`Groq API error: ${errorData.error?.message || response.statusText}`)
    }

    const data = await response.json()
    return data.choices?.[0]?.message?.content || '{}'
  } catch (error) {
    throw error
  }
}

// Parse resume with Google Gemini (TIER 2 - Free tier available)
async function parseResumeWithGemini(file: File, fileName: string, apiKey: string): Promise<string> {
  if (!apiKey) {
    throw new Error('Google Gemini API key not configured')
  }

  try {
    const extractedText = await extractTextFromFile(file, fileName)
    const prompt = createBulkResumeParsingPrompt(fileName)

    // Use gemini-2.5-flash first (faster), fallback to pro if needed
    const model = AI_MODELS.GEMINI_FLASH

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `${prompt}\n\nResume Text:\n${extractedText}`
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 2000
        },
        systemInstruction: {
          parts: [
            {
              text: 'You are an expert resume parser. Extract information from the resume text and return ONLY valid JSON, no markdown, no explanations.'
            }
          ]
        }
      })
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(`Gemini API error: ${errorData.error?.message || response.statusText}`)
    }

    const data = await response.json()
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text
    if (!content) {
      throw new Error('No content in Gemini response')
    }
    return content
  } catch (error) {
    throw error
  }
}

// Parse resume with OpenAI GPT-4o-mini (TIER 3 - Paid, last resort)
async function parseResumeWithOpenAI(file: File, fileName: string): Promise<string> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OpenAI API key not configured')
  }

  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  })

  // Extract text from the file first
  const extractedText = await extractTextFromFile(file, fileName)
  const prompt = createBulkResumeParsingPrompt(fileName)

  const response = await openai.chat.completions.create({
    model: AI_MODELS.OPENAI_FALLBACK,
    messages: [
      {
        role: 'system',
        content: 'You are an expert resume parser. Extract information from the resume text and return ONLY valid JSON, no markdown, no explanations.'
      },
      {
        role: 'user',
        content: `${prompt}\n\nResume Text:\n${extractedText}`
      }
    ],
    temperature: 0,
    response_format: { type: 'json_object' }
  })

  return response.choices[0]?.message?.content || '{}'
}

// Helper function to validate JSON response and attempt recovery with fallbacks
async function parseResumeWithRecovery(
  file: File,
  fileName: string,
  extractedText: string,
  firstAttemptModel: string
): Promise<{ success: boolean; data?: string; error?: string; modelUsed?: string }> {
  console.log(`⚠️  JSON parsing failed from ${firstAttemptModel}. Attempting recovery with other providers...`)
  
  const errors: string[] = [`${firstAttemptModel}: JSON parsing failed`]
  
  // Try Gemini if we haven't already (and it wasn't the first attempt)
  if (!firstAttemptModel.includes('gemini')) {
    const geminiApiKey = process.env.GOOGLE_GEMINI_API_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
    if (geminiApiKey) {
      try {
        console.log(`🔄 Retrying with Gemini (${AI_MODELS.GEMINI_FLASH}) for ${fileName}...`)
        const text = await parseResumeWithGemini(file, fileName, geminiApiKey)
        console.log(`✅ Gemini recovery succeeded for ${fileName}`)
        return {
          success: true,
          data: text,
          modelUsed: `gemini-recovery/${AI_MODELS.GEMINI_FLASH}`
        }
      } catch (geminiError: any) {
        const errorMsg = geminiError?.message || geminiError?.toString() || ''
        console.warn(`⚠️  Gemini recovery failed for ${fileName}:`, errorMsg.substring(0, 100))
        errors.push(`Gemini-Recovery: ${errorMsg.substring(0, 100)}`)
      }
    }
  }
  
  // Try OpenAI as final recovery
  if (process.env.OPENAI_API_KEY) {
    try {
      console.log(`🔄 Retrying with OpenAI (${AI_MODELS.OPENAI_FALLBACK}) for ${fileName}...`)
      const text = await parseResumeWithOpenAI(file, fileName)
      console.log(`✅ OpenAI recovery succeeded for ${fileName}`)
      return {
        success: true,
        data: text,
        modelUsed: `openai-recovery/${AI_MODELS.OPENAI_FALLBACK}`
      }
    } catch (openaiError: any) {
      const errorMsg = openaiError?.message || openaiError?.toString() || ''
      console.error(`❌ OpenAI recovery failed for ${fileName}:`, errorMsg.substring(0, 100))
      errors.push(`OpenAI-Recovery: ${errorMsg.substring(0, 100)}`)
    }
  }
  
  return {
    success: false,
    error: `All recovery attempts failed. Errors: ${errors.join('; ')}`,
    modelUsed: 'recovery-failed'
  }
}

// Multi-tier AI parser with cost optimization
// Priority: Groq (free) -> Gemini (free tier) -> OpenAI (paid, last resort)
async function parseResumeWithAI(
  file: File,
  fileName: string
): Promise<{ success: boolean; data?: string; error?: string; modelUsed?: string }> {

  const errors: string[] = []

  // TIER 1: Try Groq (Free/cheap, fast)
  if (process.env.GROQ_API_KEY) {
    try {
      console.log(`🚀 TIER 1: Trying Groq (${AI_MODELS.GROQ_PRIMARY}) for ${fileName}...`)
      const text = await parseResumeWithGroq(file, fileName)
      console.log(`✅ Groq succeeded for ${fileName}`)
      return {
        success: true,
        data: text,
        modelUsed: `groq/${AI_MODELS.GROQ_PRIMARY}`
      }
    } catch (groqError: any) {
      const errorMsg = groqError?.message || groqError?.toString() || ''
      console.warn(`⚠️  Groq TIER 1 failed for ${fileName}:`, errorMsg.substring(0, 100))
      errors.push(`Groq: ${errorMsg.substring(0, 100)}`)
    }
  } else {
    console.log(`⏭️  Skipping Groq (no API key configured)`)
  }

  // TIER 2: Try Gemini (Free tier available)
  // Check for multiple possible Gemini API key env var names
  const geminiApiKey = process.env.GOOGLE_GEMINI_API_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
  if (geminiApiKey) {
    try {
      console.log(`🚀 TIER 2: Trying Gemini (${AI_MODELS.GEMINI_FLASH}) for ${fileName}...`)
      const text = await parseResumeWithGemini(file, fileName, geminiApiKey)
      console.log(`✅ Gemini succeeded for ${fileName}`)
      return {
        success: true,
        data: text,
        modelUsed: `gemini/${AI_MODELS.GEMINI_FLASH}`
      }
    } catch (geminiError: any) {
      const errorMsg = geminiError?.message || geminiError?.toString() || ''
      console.warn(`⚠️  Gemini TIER 2 failed for ${fileName}:`, errorMsg.substring(0, 100))
      errors.push(`Gemini: ${errorMsg.substring(0, 100)}`)
    }
  } else {
    console.log(`⏭️  Skipping Gemini (no API key configured - checked: GOOGLE_GEMINI_API_KEY, GEMINI_API_KEY, GOOGLE_API_KEY)`)
  }

  // TIER 3: Try OpenAI GPT-4o-mini (Paid, use only as last resort)
  if (process.env.OPENAI_API_KEY) {
    try {
      console.log(`🚀 TIER 3: Trying OpenAI GPT-4o-mini (${AI_MODELS.OPENAI_FALLBACK}) for ${fileName}...`)
      const text = await parseResumeWithOpenAI(file, fileName)
      console.log(`✅ OpenAI succeeded for ${fileName}`)
      return {
        success: true,
        data: text,
        modelUsed: `openai/${AI_MODELS.OPENAI_FALLBACK}`
      }
    } catch (openaiError: any) {
      const errorMsg = openaiError?.message || openaiError?.toString() || ''
      console.error(`❌ OpenAI TIER 3 failed for ${fileName}:`, errorMsg.substring(0, 100))
      errors.push(`OpenAI: ${errorMsg.substring(0, 100)}`)
    }
  } else {
    console.log(`⏭️  Skipping OpenAI (no API key configured)`)
  }

  // All providers failed
  return {
    success: false,
    error: `All AI providers failed. Errors: ${errors.join('; ')}`,
    modelUsed: 'none'
  }
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'bulk-resume-upload',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult
  
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const files: File[] = []
    
    // Extract all resume files
    for (const [key, value] of formData.entries()) {
      if (key.startsWith('resume_') && value instanceof File) {
        files.push(value)
      }
    }

    if (files.length === 0) {
      return NextResponse.json({ error: "No resume files found" }, { status: 400 })
    }

    // Rate limiting warning for large batches
    if (files.length > 20) {
      return NextResponse.json({ error: "Too many files. Maximum is 20 files per batch." }, { status: 400 })
    }

    // Warn about Gemini API rate limits (free tier: ~20 requests/day)
    if (files.length > 15) {
      console.warn(`⚠️  WARNING: Processing ${files.length} files. Gemini free tier has ~20 requests/day limit.`)
      console.warn(`⚠️  Consider processing in smaller batches to avoid hitting rate limits.`)
    }

    // Validate file types and sizes
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
    const allowedExtensions = ['pdf', 'doc', 'docx', 'txt']
    
    for (const file of files) {
      const fileName = file.name.toLowerCase()
      const fileExtension = fileName.split('.').pop() || ''
      
      // Check both MIME type and file extension for better validation
      const isValidType = allowedTypes.includes(file.type) || 
                         (file.type === 'application/octet-stream' && allowedExtensions.includes(fileExtension)) ||
                         allowedExtensions.includes(fileExtension)
      
      if (!isValidType) {
        return NextResponse.json({ 
          error: `Invalid file type for ${file.name}. Only PDF, DOC, DOCX, and TXT files are allowed.` 
        }, { status: 400 })
      }
      
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ 
          error: `File ${file.name} is too large. Maximum size is 10MB.` 
        }, { status: 400 })
      }
    }

    // Check tenant token balance
    const tokenInfo = await getTenantTokenInfo(user.tenantId)
    const estimatedTokensNeeded = files.length * 500 // 500 tokens per resume
    
    if (tokenInfo.remainingTokens < estimatedTokensNeeded) {
      return NextResponse.json({ 
        error: `Insufficient tokens for bulk resume processing. Estimated ${estimatedTokensNeeded} tokens needed, only ${tokenInfo.remainingTokens} remaining.`,
        tokenInfo,
        resetDate: tokenInfo.resetDate,
        estimatedTokensNeeded
      }, { status: 402 })
    }

    // Create streaming response
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        try {
          let totalTokensUsed = 0
          let successfulCount = 0
          let failedCount = 0
          const startTime = Date.now()
          const results: any[] = []

          // Adaptive rate limiting based on provider
          // Groq: needs 2-3s between requests (free tier is strict)
          // Gemini: needs 1-2s between requests
          // OpenAI: needs 1s between requests
          const DELAY_GROQ = 3000  // 3 seconds for Groq (stricter rate limits)
          const DELAY_GEMINI = 2000 // 2 seconds for Gemini
          const DELAY_OPENAI = 1000 // 1 second for OpenAI
          const DEFAULT_DELAY = 2000 // Default to 2s to be safe
          let lastDelay = DEFAULT_DELAY

          // Send initial progress
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'progress',
            data: {
              currentFile: 'Starting bulk resume processing...',
              currentFileIndex: 0,
              totalFiles: files.length,
              processed: 0,
              successful: 0,
              failed: 0,
              stage: 'Initializing',
              progress: 0,
              rateLimitInfo: `Processing with adaptive rate limiting (Groq: 3s, Gemini: 2s, OpenAI: 1s)`
            }
          })}\n\n`))

          // Process each resume with adaptive rate limiting
          for (let i = 0; i < files.length; i++) {
            const file = files[i]
            const fileStartTime = Date.now()

            // Add adaptive delay between requests (except for the first file)
            if (i > 0) {
              console.log(`⏳ Rate limiting: Waiting ${lastDelay}ms before processing next file (adaptive delay)...`)
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({
                type: 'progress',
                data: {
                  currentFile: `Waiting ${(lastDelay/1000).toFixed(1)}s (rate limit protection)...`,
                  currentFileIndex: i,
                  totalFiles: files.length,
                  processed: i,
                  successful: successfulCount,
                  failed: failedCount,
                  stage: 'Rate limiting delay',
                  progress: Math.round((i / files.length) * 100)
                }
              })}\n\n`))
              await new Promise(resolve => setTimeout(resolve, lastDelay))
            }

            try {
              // Send progress update
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({
                type: 'progress',
                data: {
                  currentFile: file.name,
                  currentFileIndex: i,
                  totalFiles: files.length,
                  processed: i,
                  successful: successfulCount,
                  failed: failedCount,
                  stage: 'Parsing resume with AI...',
                  progress: Math.round((i / files.length) * 100)
                }
              })}\n\n`))

              // Parse resume with AI (Multi-tier: Groq -> Gemini -> OpenAI)
              const aiResult = await retryWithBackoff(
                async () => parseResumeWithAI(file, file.name),
                2, // max 2 retries (providers already have internal fallbacks)
                1500, // 1.5 second base delay
                { fileName: file.name }
              )

              // Check if AI parsing failed
              if (!aiResult.success || !aiResult.data?.data) {
                const errorMsg = aiResult.error || aiResult.data?.error || 'AI parsing failed'
                throw new Error(errorMsg)
              }

              const text = aiResult.data.data
              const modelUsed = aiResult.data.modelUsed || 'unknown'
              const retriesUsed = aiResult.retries || 0

              // Adaptive rate limiting: adjust delay based on which provider was used
              if (modelUsed.includes('groq')) {
                lastDelay = DELAY_GROQ // 3s for Groq
                console.log(`📊 Using Groq - setting next delay to ${DELAY_GROQ}ms`)
              } else if (modelUsed.includes('gemini')) {
                lastDelay = DELAY_GEMINI // 2s for Gemini
                console.log(`📊 Using Gemini - setting next delay to ${DELAY_GEMINI}ms`)
              } else if (modelUsed.includes('openai')) {
                lastDelay = DELAY_OPENAI // 1s for OpenAI (higher limits)
                console.log(`📊 Using OpenAI - setting next delay to ${DELAY_OPENAI}ms`)
              } else {
                lastDelay = DEFAULT_DELAY // Default to 2s
              }

              if (retriesUsed > 0) {
                console.log(`✅ Successfully parsed ${file.name} after ${retriesUsed} retries using ${modelUsed}`)
              } else {
                console.log(`✅ Successfully parsed ${file.name} using ${modelUsed}`)
              }

              // Estimate tokens used
              const promptEstimate = createBulkResumeParsingPrompt(file.name)
              const promptTokens = Math.ceil(promptEstimate.length / 4)
              const responseTokens = Math.ceil(text.length / 4)
              const fileTokens = Math.ceil(file.size / 4)
              const tokensForThisFile = promptTokens + responseTokens + Math.min(fileTokens, 1000)
              totalTokensUsed += tokensForThisFile

              // Parse AI response
              let jsonText = text.trim()

              // Log the raw response for debugging
              console.log(`AI Response length for ${file.name}:`, text.length)
              console.log(`AI Response for ${file.name}:`, jsonText.substring(0, 200) + '...')

              if (jsonText.startsWith('```json')) {
                jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '')
              } else if (jsonText.startsWith('```')) {
                jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '')
              }

              // Validate JSON before parsing
              if (!jsonText || jsonText.length < 10) {
                console.error(`Invalid AI response for ${file.name} - too short or empty:`, jsonText)
                throw new Error('AI returned an empty or invalid response for this resume')
              }

              let parsedData
              try {
                parsedData = JSON.parse(jsonText)
              } catch (parseError) {
                console.error(`Failed to parse AI response for ${file.name}:`, parseError)
                console.error(`Full JSON text that failed (length: ${jsonText.length}):`, jsonText.substring(0, 500))

                // Try to fix common JSON issues
                let fixedJson = jsonText
                let fixedSuccessfully = false
                
                // Add closing bracket if missing
                if (!fixedJson.endsWith('}')) {
                  // Count opening and closing braces
                  const openBraces = (fixedJson.match(/{/g) || []).length
                  const closeBraces = (fixedJson.match(/}/g) || []).length
                  const missingBraces = openBraces - closeBraces

                  // Try to close arrays and objects
                  if (fixedJson.includes('"skills": [') && !fixedJson.includes(']')) {
                    fixedJson = fixedJson.trim()
                    // Remove trailing comma if any
                    if (fixedJson.endsWith(',')) {
                      fixedJson = fixedJson.slice(0, -1)
                    }
                    // Add closing bracket for skills array
                    fixedJson += '\n  ]'
                  }

                  // Add missing closing braces
                  for (let i = 0; i < missingBraces; i++) {
                    fixedJson += '\n}'
                  }

                  console.log(`Attempting to fix truncated JSON...`)
                  try {
                    parsedData = JSON.parse(fixedJson)
                    console.log(`✅ Successfully fixed and parsed JSON for ${file.name}`)
                    fixedSuccessfully = true
                  } catch (fixError) {
                    console.error(`Could not fix JSON - attempting recovery with different provider:`, fixError)
                    // Trigger recovery with other providers
                    const recoveryResult = await parseResumeWithRecovery(file, file.name, text, modelUsed)
                    if (recoveryResult.success) {
                      // Re-parse the recovered JSON
                      try {
                        let recoveredJson = recoveryResult.data!.trim()
                        if (recoveredJson.startsWith('```json')) {
                          recoveredJson = recoveredJson.replace(/^```json\n?/, '').replace(/\n?```$/, '')
                        } else if (recoveredJson.startsWith('```')) {
                          recoveredJson = recoveredJson.replace(/^```\n?/, '').replace(/\n?```$/, '')
                        }
                        parsedData = JSON.parse(recoveredJson)
                        modelUsed = recoveryResult.modelUsed || modelUsed
                        fixedSuccessfully = true
                        console.log(`✅ Recovery provider succeeded: ${modelUsed}`)
                      } catch (recoveryParseError) {
                        console.error(`Recovery provider also failed to produce valid JSON:`, recoveryParseError)
                      }
                    } else {
                      console.error(`Recovery with other providers failed:`, recoveryResult.error)
                    }
                    
                    if (!fixedSuccessfully) {
                      throw new Error('Failed to parse resume data - all providers failed')
                    }
                  }
                } else {
                  // JSON is malformed but we can't auto-fix it
                  // Try recovery with other providers
                  console.log(`JSON malformed - attempting recovery with different provider...`)
                  const recoveryResult = await parseResumeWithRecovery(file, file.name, text, modelUsed)
                  if (recoveryResult.success) {
                    try {
                      let recoveredJson = recoveryResult.data!.trim()
                      if (recoveredJson.startsWith('```json')) {
                        recoveredJson = recoveredJson.replace(/^```json\n?/, '').replace(/\n?```$/, '')
                      } else if (recoveredJson.startsWith('```')) {
                        recoveredJson = recoveredJson.replace(/^```\n?/, '').replace(/\n?```$/, '')
                      }
                      parsedData = JSON.parse(recoveredJson)
                      modelUsed = recoveryResult.modelUsed || modelUsed
                      console.log(`✅ Recovery provider succeeded: ${modelUsed}`)
                    } catch (recoveryParseError) {
                      console.error(`Recovery provider produced invalid JSON:`, recoveryParseError)
                      throw new Error('Failed to parse resume data from any AI provider')
                    }
                  } else {
                    throw new Error('Failed to parse resume data from AI response')
                  }
                }
              }

              // Helper function to validate and clean URLs
              const cleanUrl = (url: string | null): string | null => {
                if (!url || url === 'null' || url.trim() === '') return null
                const cleaned = url.trim()
                // Check if it looks like a valid URL
                try {
                  new URL(cleaned.startsWith('http') ? cleaned : `https://${cleaned}`)
                  return cleaned.startsWith('http') ? cleaned : `https://${cleaned}`
                } catch {
                  return null
                }
              }

              // Clean and validate the parsed data with ALL recruiter-focused fields
              const candidateData: any = {
                name: parsedData.name || 'Unknown',
                email: parsedData.email || '',
                phone: parsedData.phone || '',
                location: parsedData.currentLocation || parsedData.location || '',
                currentLocation: parsedData.currentLocation || parsedData.location || '',
                experience: Math.max(0, Math.min(50, parseInt(parsedData.experience) || 0)),
                skills: Array.isArray(parsedData.skills) ? parsedData.skills.slice(0, 30) : [],
                education: parsedData.education || 'Not specified',
                linkedinUrl: cleanUrl(parsedData.linkedinUrl),
                githubUrl: cleanUrl(parsedData.githubUrl),
                portfolioUrl: cleanUrl(parsedData.portfolioUrl),
                // Compensation & Package
                currentCtc: parsedData.currentCtc ? parseFloat(parsedData.currentCtc) : null,
                currentCtcCurrency: parsedData.currentCtcCurrency || 'USD',
                expectedCtc: parsedData.expectedCtc ? parseFloat(parsedData.expectedCtc) : null,
                expectedCtcCurrency: parsedData.expectedCtcCurrency || 'USD',
                salaryNegotiable: parsedData.salaryNegotiable === true || parsedData.salaryNegotiable === 'true',
                // Notice Period & Joining
                noticePeriod: parsedData.noticePeriod ? parseInt(parsedData.noticePeriod) : 30,
                noticePeriodNegotiable: parsedData.noticePeriodNegotiable === true || parsedData.noticePeriodNegotiable === 'true',
                earliestJoiningDate: parsedData.earliestJoiningDate || null,
                // Current Employment
                currentCompany: parsedData.currentCompany || null,
                currentDesignation: parsedData.currentDesignation || null,
                totalExperienceYears: parsedData.totalExperienceYears ? parseFloat(parsedData.totalExperienceYears) : null,
                relevantExperienceYears: parsedData.relevantExperienceYears ? parseFloat(parsedData.relevantExperienceYears) : null,
                // Location & Relocation
                preferredLocations: Array.isArray(parsedData.preferredLocations) ? parsedData.preferredLocations : [],
                willingToRelocate: parsedData.willingToRelocate === true || parsedData.willingToRelocate === 'true',
                workModePreference: parsedData.workModePreference || 'hybrid',
                // Work Authorization
                workAuthorization: parsedData.workAuthorization || null,
                visaStatus: parsedData.visaStatus || null,
                requiresSponsorship: parsedData.requiresSponsorship === true || parsedData.requiresSponsorship === 'true',
                // Education
                highestEducation: parsedData.highestEducation || null,
                specialization: parsedData.specialization || null,
                // Source & Availability
                source: parsedData.source || 'Bulk Upload',
                referralName: parsedData.referralName || null,
                availabilityForInterview: parsedData.availabilityForInterview || null,
                summary: parsedData.summary || null,
                // Metadata
                originalFileName: file.name,
                fileSize: file.size,
                processingTime: (Date.now() - fileStartTime) / 1000,
                modelUsed: modelUsed, // Track which AI model was used
                // Status fields
                success: false,
                error: null,
                errorType: null,
                id: null,
                resumeUrl: null
              }

              // Check for existing candidate BEFORE uploading to save storage
              // Be more lenient with validation - allow candidates with name only if email is missing
              if (candidateData.name && candidateData.name !== 'Unknown' && candidateData.name.trim().length > 1) {
                try {
                  console.log(`Processing candidate: ${candidateData.name} (${candidateData.email})`)
                  
                  // CHECK FOR EXISTING CANDIDATE FIRST (before uploading to Cloudinary)
                  let existingCandidate = { rows: [] }
                  if (candidateData.email && candidateData.email.trim()) {
                    console.log(`🔍 Checking for existing candidate with email: ${candidateData.email}`)
                    existingCandidate = await executeQuery(
                      `SELECT id FROM candidates WHERE email = $1 AND tenant_id = $2`,
                      [candidateData.email.toLowerCase().trim(), user.tenantId]
                    )
                  }

                  if (existingCandidate.rows.length > 0) {
                    console.log(`✅ Candidate already exists: ${candidateData.email} - Skipping upload and database insert`)
                    candidateData.success = false
                    candidateData.error = 'Candidate with this email already exists'
                    failedCount++
                  } else {
                    // NEW CANDIDATE: Now upload to Cloudinary only if it's a new candidate
                    const buffer = Buffer.from(await file.arrayBuffer())
                    const timestamp = Date.now()
                    const ext = file.name.split('.').pop() || 'pdf'
                    const filename = `${candidateData.name.replace(/\s+/g, '_')}_${timestamp}.${ext}`
                    
                    console.log(`📤 Uploading file to Cloudinary: ${filename}`)
                    const uploadResult = await cloudinaryUploader.uploadResume(buffer, filename)
                    candidateData.resumeUrl = uploadResult.url
                    console.log(`✅ File uploaded successfully: ${uploadResult.url}`)
                    // Generate candidate ID
                    const candidateId = `cand_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
                    console.log(`Creating new candidate with ID: ${candidateId}`)

                    // Create candidate in database with ALL recruiter-focused fields
                    const candidateResult = await executeQuery(`
                      INSERT INTO candidates (
                        id, user_id, tenant_id, name, email, phone, location, experience,
                        skills, resume_url, linkedin_url, github_url, portfolio_url,
                        current_company, current_designation, total_experience_years, relevant_experience_years,
                        current_ctc, current_ctc_currency, expected_ctc, expected_ctc_currency,
                        salary_negotiable, notice_period, notice_period_negotiable, earliest_joining_date,
                        current_location, preferred_locations, willing_to_relocate, work_mode_preference,
                        work_authorization, visa_status, requires_sponsorship,
                        highest_education, specialization,
                        source, referral_name, availability_for_interview,
                        summary, created_at, updated_at
                      )
                      VALUES (
                        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
                        $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25,
                        $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37,
                        $38, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
                      )
                      RETURNING id
                    `, [
                      candidateId,
                      null, // user_id is null for AI-created candidates
                      user.tenantId,
                      candidateData.name.trim(),
                      candidateData.email ? candidateData.email.toLowerCase().trim() : null,
                      candidateData.phone || null,
                      candidateData.location || null,
                      candidateData.experience,
                      JSON.stringify(candidateData.skills),
                      candidateData.resumeUrl,
                      candidateData.linkedinUrl,
                      candidateData.githubUrl,
                      candidateData.portfolioUrl,
                      candidateData.currentCompany,
                      candidateData.currentDesignation,
                      candidateData.totalExperienceYears,
                      candidateData.relevantExperienceYears,
                      candidateData.currentCtc,
                      candidateData.currentCtcCurrency,
                      candidateData.expectedCtc,
                      candidateData.expectedCtcCurrency,
                      candidateData.salaryNegotiable,
                      candidateData.noticePeriod,
                      candidateData.noticePeriodNegotiable,
                      candidateData.earliestJoiningDate,
                      candidateData.currentLocation,
                      JSON.stringify(candidateData.preferredLocations),
                      candidateData.willingToRelocate,
                      candidateData.workModePreference,
                      candidateData.workAuthorization,
                      candidateData.visaStatus,
                      candidateData.requiresSponsorship,
                      candidateData.highestEducation,
                      candidateData.specialization,
                      candidateData.source,
                      candidateData.referralName,
                      candidateData.availabilityForInterview,
                      candidateData.summary
                    ])

                    console.log(`Candidate created successfully: ${candidateId}`)
                    candidateData.id = candidateId
                    candidateData.success = true
                    successfulCount++
                  }

                } catch (dbError) {
                  console.error(`Database error for ${file.name}:`, dbError)
                  candidateData.success = false
                  candidateData.error = `Database error: ${dbError instanceof Error ? dbError.message : 'Unknown error'}`
                  candidateData.errorType = 'database_error'
                  failedCount++
                }
              } else {
                candidateData.success = false
                candidateData.error = 'Missing required information (name or email)'
                candidateData.errorType = 'validation_error'
                failedCount++
              }

              results.push(candidateData)

            } catch (error) {
              console.error(`Error processing ${file.name}:`, error)

              // Categorize the error
              const errorMessage = error instanceof Error ? error.message : 'Processing failed'
              let errorType = 'unknown_error'

              if (errorMessage.includes('rate limit') || errorMessage.includes('429')) {
                errorType = 'rate_limit'
              } else if (errorMessage.includes('overloaded') || errorMessage.includes('503')) {
                errorType = 'service_unavailable'
              } else if (errorMessage.includes('unsupported') || errorMessage.includes('MIME')) {
                errorType = 'unsupported_format'
              } else if (errorMessage.includes('parse') || errorMessage.includes('JSON')) {
                errorType = 'parse_error'
              }

              const failedResult = {
                originalFileName: file.name,
                fileSize: file.size,
                processingTime: (Date.now() - fileStartTime) / 1000,
                success: false,
                error: errorMessage,
                errorType: errorType
              }

              results.push(failedResult)
              failedCount++
            }

            // Send updated progress
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({
              type: 'progress',
              data: {
                currentFile: file.name,
                currentFileIndex: i + 1,
                totalFiles: files.length,
                processed: i + 1,
                successful: successfulCount,
                failed: failedCount,
                stage: `Completed ${file.name}`,
                progress: Math.round(((i + 1) / files.length) * 100)
              }
            })}\n\n`))
          }

          // Update token usage
          try {
            await updateTenantTokenUsage(
              user.tenantId!,
              totalTokensUsed,
              'bulk_resume_processing',
              {
                totalResumes: files.length,
                successfulCount,
                failedCount,
                processingTime: (Date.now() - startTime) / 1000
              }
            )
          } catch (tokenError) {
            console.error('Error updating token usage:', tokenError)
          }

          // Separate successful and failed results
          const failedFiles = results.filter(r => !r.success)
          const successfulFiles = results.filter(r => r.success)

          // Send final result
          const finalResult = {
            success: true,
            totalFiles: files.length,
            successfulCount,
            failedCount,
            results,
            failedFiles, // Detailed list of failed files with error types
            successfulFiles,
            processingTime: (Date.now() - startTime) / 1000,
            tokensUsed: totalTokensUsed
          }

          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'complete',
            data: finalResult
          })}\n\n`))

        } catch (error) {
          console.error('Bulk resume processing error:', error)
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: error instanceof Error ? error.message : 'Bulk processing failed'
          })}\n\n`))
        } finally {
          controller.close()
        }
      }
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    })

  } catch (error) {
    console.error("Bulk resume upload error:", error)
        // Consume tokens for failed operation
    await consumeTokens(tokenUsage?.tokensUsed || 0, {
      operationType: 'bulk-resume-upload',
      success: false
    })

    return NextResponse.json({
      error: error instanceof Error ? error.message : "Bulk processing failed. Please try again."
    }, { status: 500 })
  }
}

export const maxDuration = 300
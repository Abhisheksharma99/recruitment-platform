import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import OpenAI from "openai"
import pdfParse from "pdf-parse"
import cloudinaryUploader from "@/lib/cloudinary-upload"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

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

// Extract text from PDF files
async function extractTextFromPDF(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const data = await pdfParse(Buffer.from(buffer))
  return data.text
}

// Extract text from any supported file format
async function extractTextFromFile(file: File): Promise<string> {
  const fileName = file.name.toLowerCase()

  if (fileName.endsWith('.pdf')) {
    return await extractTextFromPDF(file)
  } else if (fileName.endsWith('.txt')) {
    const buffer = await file.arrayBuffer()
    return Buffer.from(buffer).toString('utf-8')
  } else if (fileName.endsWith('.docx') || fileName.endsWith('.doc')) {
    // For DOCX, just extract as text (you can add mammoth.js for better parsing)
    const buffer = await file.arrayBuffer()
    return Buffer.from(buffer).toString('utf-8')
  } else {
    throw new Error('Unsupported file format')
  }
}

// Parse resume with Groq (TIER 1 - Free/cheap, fast)
async function parseResumeWithGroq(file: File, extractedText: string, prompt: string, retryCount: number = 0): Promise<string> {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('Groq API key not configured')
  }

  try {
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

    // Handle rate limiting (429 Too Many Requests)
    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after')
      const delayMs = retryAfter ? parseInt(retryAfter) * 1000 : Math.min(1000 * Math.pow(2, retryCount), 30000)
      
      console.warn(`⚠️  Groq rate limit reached (429). Retry count: ${retryCount}. Waiting ${delayMs}ms before retry...`)
      
      // Max 3 retries with exponential backoff
      if (retryCount < 3) {
        await new Promise(resolve => setTimeout(resolve, delayMs))
        return parseResumeWithGroq(file, extractedText, prompt, retryCount + 1)
      } else {
        throw new Error(`Groq rate limit reached after ${retryCount} retries`)
      }
    }

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(`Groq API error: ${errorData.error?.message || response.statusText}`)
    }

    const data = await response.json()
    return data.choices?.[0]?.message?.content || '{}'
  } catch (error) {
    throw error
  }
}

// Parse resume with Google Gemini (TIER 2 - Free tier available)
async function parseResumeWithGemini(file: File, extractedText: string, prompt: string, apiKey: string): Promise<string> {
  if (!apiKey) {
    throw new Error('Google Gemini API key not configured')
  }

  try {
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
      const errorData = await response.json()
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
async function parseResumeWithOpenAI(file: File, extractedText: string, prompt: string): Promise<string> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OpenAI API key not configured')
  }

  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  })

  const result = await openai.chat.completions.create({
    model: AI_MODELS.OPENAI_FALLBACK,
    messages: [
      {
        role: 'system',
        content: 'You are an expert resume parser. Extract information and return ONLY valid JSON, no markdown, no explanations.'
      },
      {
        role: 'user',
        content: `${prompt}\n\nResume Text:\n${extractedText}`
      }
    ],
    temperature: 0,
    response_format: { type: 'json_object' }
  })

  return result.choices[0]?.message?.content || '{}'
}

// Multi-tier AI parser with cost optimization
// Priority: Groq (free) -> Gemini (free tier) -> OpenAI (paid, last resort)
async function parseResumeWithAI(
  file: File,
  extractedText: string,
  prompt: string
): Promise<{ success: boolean; data?: string; error?: string; modelUsed?: string }> {

  const errors: string[] = []

  // TIER 1: Try Groq (Free/cheap, fast)
  if (process.env.GROQ_API_KEY) {
    try {
      console.log(`🚀 TIER 1: Trying Groq (${AI_MODELS.GROQ_PRIMARY}) for ${file.name}...`)
      const text = await parseResumeWithGroq(file, extractedText, prompt)
      console.log(`✅ Groq succeeded for ${file.name}`)
      return {
        success: true,
        data: text,
        modelUsed: `groq/${AI_MODELS.GROQ_PRIMARY}`
      }
    } catch (groqError: any) {
      const errorMsg = groqError?.message || groqError?.toString() || ''
      console.warn(`⚠️  Groq TIER 1 failed for ${file.name}:`, errorMsg.substring(0, 100))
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
      console.log(`🚀 TIER 2: Trying Gemini (${AI_MODELS.GEMINI_FLASH}) for ${file.name}...`)
      const text = await parseResumeWithGemini(file, extractedText, prompt, geminiApiKey)
      console.log(`✅ Gemini succeeded for ${file.name}`)
      return {
        success: true,
        data: text,
        modelUsed: `gemini/${AI_MODELS.GEMINI_FLASH}`
      }
    } catch (geminiError: any) {
      const errorMsg = geminiError?.message || geminiError?.toString() || ''
      console.warn(`⚠️  Gemini TIER 2 failed for ${file.name}:`, errorMsg.substring(0, 100))
      errors.push(`Gemini: ${errorMsg.substring(0, 100)}`)
    }
  } else {
    console.log(`⏭️  Skipping Gemini (no API key configured - checked: GOOGLE_GEMINI_API_KEY, GEMINI_API_KEY, GOOGLE_API_KEY)`)
  }

  // TIER 3: Try OpenAI GPT-4o-mini (Paid, use only as last resort)
  if (process.env.OPENAI_API_KEY) {
    try {
      console.log(`🚀 TIER 3: Trying OpenAI GPT-4o-mini (${AI_MODELS.OPENAI_FALLBACK}) for ${file.name}...`)
      const text = await parseResumeWithOpenAI(file, extractedText, prompt)
      console.log(`✅ OpenAI succeeded for ${file.name}`)
      return {
        success: true,
        data: text,
        modelUsed: `openai/${AI_MODELS.OPENAI_FALLBACK}`
      }
    } catch (openaiError: any) {
      const errorMsg = openaiError?.message || openaiError?.toString() || ''
      console.error(`❌ OpenAI TIER 3 failed for ${file.name}:`, errorMsg.substring(0, 100))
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

function createResumeParsingPrompt() {
  return `You are a resume parser. Extract the following information from this resume and return ONLY a valid JSON object with no additional text, explanation, or markdown formatting.

Return this exact JSON structure:
{
  "name": "candidate full name",
  "email": "email@example.com",
  "phone": "phone number",
  "location": "city, country",
  "experience": 5,
  "skills": ["skill1", "skill2", "skill3"],
  "summary": "brief professional summary in 1-2 sentences",
  "education": "highest degree and institution",
  "linkedinUrl": "linkedin profile URL or empty string",
  "githubUrl": "github profile URL or empty string",
  "portfolioUrl": "portfolio website URL or empty string"
}

IMPORTANT:
- Return ONLY the JSON object, no other text
- Experience must be a number (years of experience)
- Skills must be an array of strings
- Use empty string "" for missing text fields
- Use empty array [] for missing skills
- Do not include markdown code blocks or any formatting
- Do not include any explanations before or after the JSON`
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

    // Validate file name for security - allow common resume file name patterns
    const fileName = file.name
    // Allow alphanumeric, spaces, dots, dashes, underscores, brackets, and parentheses
    if (!/^[a-zA-Z0-9._\-\s\[\]\(\)]+\.(pdf|doc|docx|txt)$/i.test(fileName)) {
      await consumeTokens(0, {
        operationType: 'resume_parsing',
        success: false
      })

      return NextResponse.json({
        error: "Invalid file name. Use only alphanumeric characters, spaces, dots, dashes, underscores, and brackets."
      }, { status: 400 })
    }
    
    // Estimate tokens needed for parsing (roughly 300-500 tokens per resume)
    const estimatedTokensNeeded = 500

    if (tokenUsage.remainingTokens < estimatedTokensNeeded) {
      return NextResponse.json({
        error: `Insufficient tokens for resume parsing. Estimated ${estimatedTokensNeeded} tokens needed, only ${tokenUsage.remainingTokens} remaining.`,
        tokenUsage,
        resetDate: tokenUsage.resetDate,
        estimatedTokensNeeded
      }, { status: 429 })
    }

    const startTime = Date.now()
    let totalTokensUsed = 0

    // Extract text from file
    const extractedText = await extractTextFromFile(file)
    const prompt = createResumeParsingPrompt()

    // Parse resume with multi-tier AI providers (Priority: Groq -> Gemini -> OpenAI)
    const aiResult = await parseResumeWithAI(file, extractedText, prompt)
    
    if (!aiResult.success) {
      await consumeTokens(0, {
        operationType: 'resume_parsing',
        success: false
      })
      return NextResponse.json({
        error: aiResult.error || "All AI providers failed. Please try again later."
      }, { status: 503 })
    }

    const text = aiResult.data || '{}'

    // Estimate tokens used (higher estimate for fallback providers)
    const promptTokens = Math.ceil(prompt.length / 4)
    const responseTokens = Math.ceil(text.length / 4)
    const fileTokens = Math.ceil(file.size / 4)
    totalTokensUsed = promptTokens + responseTokens + Math.min(fileTokens, 1000)

    // Parse AI response
    let jsonText = text.trim()

    // Log the raw response for debugging
    console.log('AI Response length:', text.length)
    console.log('AI Response preview:', text.substring(0, 200))

    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '')
    } else if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '')
    }

    // Validate JSON before parsing
    if (!jsonText || jsonText.length < 10) {
      console.error('Invalid AI response - too short or empty:', jsonText)
      await consumeTokens(0, {
        operationType: 'resume_parsing',
        success: false
      })
      return NextResponse.json({
        error: "AI returned an empty or invalid response. Please try again or check if the resume file is readable."
      }, { status: 400 })
    }

    let parsedData
    try {
      parsedData = JSON.parse(jsonText)
    } catch (parseError) {
      console.error('JSON Parse Error:', parseError)
      console.error('Full JSON text that failed (length:', jsonText.length, '):', jsonText)

      // Try to fix common JSON issues (truncated responses)
      let fixedJson = jsonText
      if (!fixedJson.endsWith('}')) {
        const openBraces = (fixedJson.match(/{/g) || []).length
        const closeBraces = (fixedJson.match(/}/g) || []).length
        const missingBraces = openBraces - closeBraces

        // Try to close arrays and objects
        if (fixedJson.includes('"skills": [') && !fixedJson.includes(']')) {
          fixedJson = fixedJson.trim()
          if (fixedJson.endsWith(',')) {
            fixedJson = fixedJson.slice(0, -1)
          }
          fixedJson += '\n  ]'
        }

        // Add missing closing braces
        for (let i = 0; i < missingBraces; i++) {
          fixedJson += '\n}'
        }

        console.log('Attempting to fix truncated JSON...')
        try {
          parsedData = JSON.parse(fixedJson)
          console.log('Successfully fixed and parsed JSON')
        } catch (fixError) {
          console.error('Could not fix JSON:', fixError)
          await consumeTokens(0, {
            operationType: 'resume_parsing',
            success: false
          })
          return NextResponse.json({
            error: "Failed to parse AI response. The AI returned malformed data. Please try again with a different resume format."
          }, { status: 400 })
        }
      } else {
        await consumeTokens(0, {
          operationType: 'resume_parsing',
          success: false
        })
        return NextResponse.json({
          error: "Failed to parse AI response. The AI returned malformed data. Please try again with a different resume format."
        }, { status: 400 })
      }
    }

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
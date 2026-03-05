import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import { GoogleGenerativeAI } from "@google/generative-ai"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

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
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'job-description',
    estimatedTokens: 800,
    maxRequestsPerMinute: 15
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    const encoder = new TextEncoder()
  
  // Create streaming response
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const user = await getCurrentUser()
        if (!user || !user.tenantId) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Unauthorized or no tenant'
          })}\n\n`))
          controller.close()
          return
        }

        const jobData: JobGenerationRequest = await request.json()

        if (!jobData.title || !jobData.department) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Job title and department are required'
          })}\n\n`))
          controller.close()
          return
        }

        // Send initial progress
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Checking token balance...',
            progress: 5,
            completed: false
          }
        })}\n\n`))

        // Check tenant token balance first
        const tokenInfo = await getTenantTokenInfo(user.tenantId)
        
        if (tokenInfo.remainingTokens <= 0) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'No AI tokens remaining. Please contact support to upgrade your plan or wait for monthly reset.',
            tokenInfo,
            resetDate: tokenInfo.resetDate
          })}\n\n`))
          controller.close()
          return
        }
        
        if (tokenInfo.remainingTokens < 100) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Insufficient tokens for job description generation (minimum 100 tokens required).',
            tokenInfo,
            resetDate: tokenInfo.resetDate
          })}\n\n`))
          controller.close()
          return
        }

        // Send progress update
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Initializing AI model...',
            progress: 15,
            completed: false
          }
        })}\n\n`))

        const startTime = Date.now()

        const prompt = createJobDescriptionPrompt(jobData)

        // Send progress update
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: `Generating job description for ${jobData.title}...`,
            progress: 40,
            completed: false
          }
        })}\n\n`))

        let text = ''
        let modelUsed = 'unknown'

        // TIER 1: Try Groq (Free/cheap, fast) - llama-3.3-70b-versatile for creative job descriptions
        if (process.env.GROQ_API_KEY) {
          try {
            console.log('🚀 TIER 1: Trying Groq (llama-3.3-70b-versatile) for job description...')
            const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                model: 'llama-3.3-70b-versatile',
                messages: [
                  {
                    role: 'system',
                    content: 'You are an expert job description writer. Return only valid JSON, no markdown, no explanations.'
                  },
                  {
                    role: 'user',
                    content: prompt
                  }
                ],
                temperature: 0.7,
                max_tokens: 1024
              })
            })

            if (response.ok) {
              const data = await response.json()
              text = data.choices?.[0]?.message?.content || ''
              modelUsed = 'groq/llama-3.3-70b-versatile'
              console.log('✅ Groq succeeded for job description')
            } else {
              throw new Error(`Groq API error: ${response.statusText}`)
            }
          } catch (groqError) {
            console.warn('⚠️  Groq TIER 1 failed, falling back to Gemini:', groqError)
          }
        }

        // TIER 2: Fallback to Gemini if Groq failed
        if (!text) {
          try {
            console.log('🚀 TIER 2: Trying Gemini (gemini-2.0-flash) as fallback...')
            const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
            const model = genAI.getGenerativeModel({
              model: "gemini-2.0-flash",
              generationConfig: {
                temperature: 0.7,
                topP: 0.95,
                topK: 20,
                maxOutputTokens: 1024,
              }
            })

            const result = await model.generateContent(prompt)
            const response = await result.response
            text = response.text()
            modelUsed = 'gemini/gemini-2.0-flash'
            console.log('✅ Gemini succeeded for job description')
          } catch (geminiError) {
            console.error('❌ Gemini TIER 2 also failed:', geminiError)
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({
              type: 'error',
              message: 'All AI providers failed. Please try again.'
            })}\n\n`))
            controller.close()
            return
          }
        }

        // Send progress update
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Processing AI response...',
            progress: 70,
            completed: false
          }
        })}\n\n`))

        // Estimate tokens used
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

        let generatedContent
        try {
          generatedContent = JSON.parse(jsonText)
        } catch (parseError) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Failed to parse AI response. Please try again.'
          })}\n\n`))
          controller.close()
          return
        }

        // Double-check token usage
        if (totalTokensUsed > tokenInfo.remainingTokens) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Estimated token usage exceeds available tokens.',
            estimatedTokens: totalTokensUsed,
            availableTokens: tokenInfo.remainingTokens
          })}\n\n`))
          controller.close()
          return
        }

        // Send progress update
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Updating token usage...',
            progress: 85,
            completed: false
          }
        })}\n\n`))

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

        if (!tokenUpdateResult.success) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Failed to update token usage. Please try again.'
          })}\n\n`))
          controller.close()
          return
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

        // Send final result
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'result',
          data: {
            success: true,
            data: cleanedResult,
            tokensUsed: totalTokensUsed,
            processingTime: Date.now() - startTime,
            modelUsed,
            tokenInfo: {
              remainingTokens: tokenUpdateResult.remainingTokens,
              usedThisMonth: tokenUpdateResult.usedThisMonth,
              monthlyLimit: tokenUpdateResult.monthlyLimit
            }
          }
        })}\n\n`))

        // Send completion
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Job description generated successfully!',
            progress: 100,
            completed: true
          }
        })}\n\n`))

      } catch (error) {
        console.error('Job description streaming error:', error)
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'error',
          message: error instanceof Error ? error.message : 'Failed to generate job description'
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
    }
  })

  } catch (error) {
    console.error('Job description API error:', error)
    return NextResponse.json(
      { error: 'Failed to generate job description' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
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
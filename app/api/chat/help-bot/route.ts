import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

const PLATFORM_CONTEXT = `You are the AI Help Assistant for NCHRecruitPro, a comprehensive recruitment and HR management platform. You help users understand and navigate platform features.

Key platform features you should know about:
- AI Resume Matching: Analyzes resumes against job requirements with ML-powered compatibility scoring
- Culture Fit Scoring: Evaluates candidate alignment with company values
- Smart Interview Scheduling: Automated coordination across time zones
- Candidate Pipeline: Visual drag-and-drop pipeline management with stages (Applied, Screening, Interview, Offer, Hired)
- Lead Generation: Discover potential hiring companies through AI-powered lead discovery
- Employee Management: Full lifecycle management from onboarding to offboarding
- Payroll & Compensation: Automated payroll processing with multi-currency support
- Performance Management: Goal setting, reviews, and 360-degree feedback
- Time & Attendance: Clock in/out, timesheets, and leave management
- Skill Gap Analysis: Compare employee skills with role requirements
- Tests & Assessments: Create, assign, and review candidate assessments
- Org Chart Builder: AI-powered organizational structure visualization
- Wellbeing Pulse: Employee mental health monitoring through check-ins

Always be helpful, concise, and accurate. If you don't know something specific, suggest the user check the relevant module or contact support.`

async function callGeminiAI(message: string, context: string): Promise<{ content: string; tokensUsed: number }> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_API_KEY || process.env.GOOGLE_API_KEY
  if (!apiKey) {
    throw new Error('No AI API key configured')
  }

  const contextPrompt = context ? `The user is currently on the "${context}" page of the platform.` : ''

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [{ text: `${contextPrompt}\n\nUser question: ${message}` }]
      }],
      systemInstruction: {
        parts: [{ text: PLATFORM_CONTEXT }]
      },
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1024,
      }
    })
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(`Gemini API error: ${errorData?.error?.message || response.statusText}`)
  }

  const data = await response.json()
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text || "I'm sorry, I couldn't process that request. Please try again."

  const promptTokens = Math.ceil(message.length / 4) + Math.ceil(PLATFORM_CONTEXT.length / 4)
  const responseTokens = Math.ceil(content.length / 4)

  return { content, tokensUsed: promptTokens + responseTokens }
}

async function callGroqAI(message: string, context: string): Promise<{ content: string; tokensUsed: number }> {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('Groq API key not configured')
  }

  const contextPrompt = context ? `The user is currently on the "${context}" page of the platform.` : ''

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'meta-llama/llama-4-maverick-17b-128e-instruct',
      messages: [
        { role: 'system', content: PLATFORM_CONTEXT },
        { role: 'user', content: `${contextPrompt}\n\nUser question: ${message}` }
      ],
      temperature: 0.7,
      max_tokens: 1024
    })
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(`Groq API error: ${errorData?.error?.message || response.statusText}`)
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content || "I'm sorry, I couldn't process that request. Please try again."
  const tokensUsed = (data.usage?.total_tokens) || Math.ceil((message.length + content.length) / 4)

  return { content, tokensUsed }
}

function generateSuggestions(message: string, context: string): string[] {
  const lowerMsg = message.toLowerCase()
  const lowerCtx = (context || '').toLowerCase()

  if (lowerMsg.includes('resume') || lowerMsg.includes('matching') || lowerCtx.includes('resume')) {
    return ['How to improve match scores?', 'What factors affect matching?', 'Can I adjust matching criteria?']
  }
  if (lowerMsg.includes('culture') || lowerMsg.includes('fit') || lowerCtx.includes('culture')) {
    return ['How to set company values?', 'Interpreting culture scores', 'Best practices for assessment']
  }
  if (lowerMsg.includes('lead') || lowerCtx.includes('lead')) {
    return ['How does lead discovery work?', 'Setting up lead scoring', 'Creating outreach campaigns']
  }
  if (lowerMsg.includes('payroll') || lowerMsg.includes('salary') || lowerCtx.includes('payroll')) {
    return ['How to process payroll?', 'Setting up compensation', 'Tax calculations guide']
  }
  if (lowerMsg.includes('interview') || lowerMsg.includes('schedule') || lowerCtx.includes('schedule')) {
    return ['Smart scheduling tips', 'Setting availability', 'Interview best practices']
  }
  if (lowerMsg.includes('test') || lowerMsg.includes('assessment') || lowerCtx.includes('test')) {
    return ['Creating assessments', 'Assigning tests to candidates', 'Reviewing test results']
  }
  if (lowerMsg.includes('employee') || lowerCtx.includes('employee') || lowerCtx.includes('hrm')) {
    return ['Managing employee records', 'Onboarding workflows', 'Performance reviews']
  }
  return ['Platform overview', 'Getting started guide', 'Common tasks']
}

export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'help-bot',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { consumeTokens } = securityResult

  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { message, context, documents } = body

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 })
    }

    // Try Groq first (free/fast), fallback to Gemini
    let aiResponse: { content: string; tokensUsed: number }
    try {
      if (process.env.GROQ_API_KEY) {
        aiResponse = await callGroqAI(message, context || '')
      } else {
        aiResponse = await callGeminiAI(message, context || '')
      }
    } catch (primaryError) {
      console.warn('Primary AI provider failed, trying fallback:', (primaryError as Error).message)
      try {
        aiResponse = await callGeminiAI(message, context || '')
      } catch (fallbackError) {
        console.error('All AI providers failed:', (fallbackError as Error).message)
        // Return a helpful static response as last resort
        aiResponse = {
          content: "I'm currently unable to connect to the AI service. Please try again in a moment, or navigate to the relevant module directly for help.",
          tokensUsed: 0
        }
      }
    }

    // Consume tokens on success
    await consumeTokens(aiResponse.tokensUsed, {
      operationType: 'help-bot',
      success: true
    })

    const suggestions = generateSuggestions(message, context || '')

    // Filter related documents safely
    const relatedDocs = Array.isArray(documents)
      ? documents
          .filter((doc: any) => {
            if (!doc?.tags || !Array.isArray(doc.tags)) return false
            const lowerMsg = message.toLowerCase()
            return doc.tags.some((tag: string) => lowerMsg.includes(tag.toLowerCase()))
          })
          .slice(0, 3)
          .map((doc: any) => ({
            title: doc.title || 'Document',
            url: doc.url || '#',
            relevance: 0.8,
          }))
      : []

    return NextResponse.json({
      content: aiResponse.content,
      suggestions: suggestions.slice(0, 3),
      documents: relatedDocs,
    })
  } catch (error) {
    console.error("Help bot error:", error)
    return NextResponse.json({
      error: "Failed to process help request",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

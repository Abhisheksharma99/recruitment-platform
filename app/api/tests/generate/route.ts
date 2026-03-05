import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import { GoogleGenerativeAI } from "@google/generative-ai"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

interface TokenUsage {
  operation: string
  tokensUsed: number
  timestamp: string
  details: Record<string, any>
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
      currentTokenData.used_this_month = 0
      currentTokenData.reset_date = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()
      currentTokenData.usage_history = currentTokenData.usage_history.slice(-50)
    }

    // Add token usage
    const newUsage: TokenUsage = {
      operation,
      tokensUsed,
      timestamp: new Date().toISOString(),
      details
    }

    currentTokenData.used_this_month += tokensUsed
    currentTokenData.usage_history = [...(currentTokenData.usage_history || []), newUsage].slice(-100)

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
    operationType: 'generate',
    estimatedTokens: 1200,
    maxRequestsPerMinute: 10
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    // Only admins, recruiters, and super_admins can generate test questions
    if (!["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({
        error: "Unauthorized - Only admins, recruiters, and super_admins can generate test questions"
      }, { status: 403 })
    }
    
    const body = await request.json()
    const { role, difficulty, type, count = 5, mcqCount, codingCount, candidateLevel, specificSkills, useAI = true } = body

    // Check tenant token balance if using AI
    if (useAI) {
      const tokenInfo = await getTenantTokenInfo(user.tenantId)
      
      if (tokenInfo.remainingTokens <= 0) {
        return NextResponse.json({
          error: "No AI tokens remaining. Please contact support to upgrade your plan or wait for monthly reset.",
          tokenInfo,
          resetDate: tokenInfo.resetDate
        }, { status: 429 })
      }
      
      // Estimate tokens needed (roughly 200 tokens per question)
      const estimatedTokensNeeded = count * 200
      
      if (tokenInfo.remainingTokens < estimatedTokensNeeded) {
        return NextResponse.json({
          error: `Insufficient tokens for AI question generation. Estimated ${estimatedTokensNeeded} tokens needed, only ${tokenInfo.remainingTokens} remaining.`,
          tokenInfo,
          resetDate: tokenInfo.resetDate,
          estimatedTokensNeeded
        }, { status: 429 })
      }
    }

    let questions: any[] = []
    let totalTokensUsed = 0

    if (useAI) {
      // Use AI to generate questions with specific counts
      questions = await generateAIQuestions(role, difficulty, type, count, candidateLevel, specificSkills, mcqCount, codingCount)
      
      // Estimate tokens used (rough calculation: ~4 chars per token)
      const promptLength = 500 + (specificSkills?.length || 0) * 20 // Base prompt + skills
      const responseLength = count * 300 // Estimated response length per question
      totalTokensUsed = Math.ceil((promptLength + responseLength) / 4)

      // Update tenant token usage
      try {
        await updateTenantTokenUsage(
          user.tenantId,
          totalTokensUsed,
          'test_question_generation',
          {
            role,
            difficulty,
            type,
            questionCount: count,
            candidateLevel,
            specificSkills: specificSkills || []
          }
        )
      } catch (tokenError) {
        console.error('Error updating token usage:', tokenError)
        // Continue with result even if token update fails
      }
    } else {
      // Use fallback template questions
      questions = await generateTemplateQuestions(role, difficulty, type, count)
    }

    return NextResponse.json({
      questions,
      tokensUsed: totalTokensUsed,
      aiGenerated: useAI,
      modelUsed: useAI ? 'groq/llama-3.3-70b-versatile or gemini/gemini-2.0-flash' : 'template'
    })

  } catch (error) {
    console.error("Error generating questions:", error)

    return NextResponse.json({
      error: "Failed to generate questions"
    }, { status: 500 })
  }
}

async function generateAIQuestions(role: string, difficulty: string, type: string, count: number, candidateLevel?: string, specificSkills?: string[], mcqCount?: number, codingCount?: number) {
  try {
    let modelUsed = 'unknown'

    const skillsContext = specificSkills && specificSkills.length > 0 
      ? `Focus on these specific skills: ${specificSkills.join(', ')}. ` 
      : ''
    
    const levelContext = candidateLevel 
      ? `Target experience level: ${candidateLevel}. ` 
      : ''

    let prompt = ''

    if (type === 'mcq' || type === 'both') {
      const actualMcqCount = mcqCount || (type === 'both' ? Math.ceil(count/2) : count)
      prompt = `Generate ${actualMcqCount} multiple choice questions for a ${role} position.

Role: ${role}
Difficulty: ${difficulty}
${levelContext}${skillsContext}

Requirements:
- Questions should test practical knowledge and problem-solving
- Each question should have 4 options with only 1 correct answer
- Questions should be relevant to real-world scenarios
- Avoid overly theoretical or trick questions
- Make questions progressively challenging for ${difficulty} level

Return JSON array only:
[
  {
    "id": "unique_id",
    "type": "mcq",
    "question": "Clear, specific question text",
    "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
    "correctAnswer": 0
  }
]`
    }

    if (type === 'coding') {
      const actualCodingCount = codingCount || count
      prompt = `Generate ${actualCodingCount} coding challenge questions for a ${role} position.

Role: ${role}
Difficulty: ${difficulty}
${levelContext}${skillsContext}

Requirements:
- Problems should be practical and role-relevant
- Include clear problem statements
- Provide meaningful test cases with input/output examples
- Difficulty appropriate for ${difficulty} level
- Focus on problem-solving and code quality

Return JSON array only:
[
  {
    "id": "unique_id",
    "type": "coding",
    "question": "Clear problem statement with requirements",
    "testCases": [
      {"input": "example input", "output": "expected output"},
      {"input": "edge case input", "output": "expected output"}
    ]
  }
]`
    }

    if (type === 'both') {
      const actualMcqCount = mcqCount || Math.ceil(count/2)
      const actualCodingCount = codingCount || Math.floor(count/2)
      prompt = `Generate ${actualMcqCount} multiple choice and ${actualCodingCount} coding questions for a ${role} position.

Role: ${role}
Difficulty: ${difficulty}
${levelContext}${skillsContext}

Return JSON array with mixed question types:
[
  {
    "id": "unique_id",
    "type": "mcq",
    "question": "MCQ question text",
    "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
    "correctAnswer": 0
  },
  {
    "id": "unique_id",
    "type": "coding",
    "question": "Coding problem statement",
    "testCases": [
      {"input": "example input", "output": "expected output"}
    ]
  }
]`
    }

    let text = ''

    // TIER 1: Try Groq (Free/cheap, fast) - llama-3.3-70b-versatile for question generation
    if (process.env.GROQ_API_KEY) {
      try {
        console.log('🚀 TIER 1: Trying Groq (llama-3.3-70b-versatile) for test generation...')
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
                content: 'You are an expert technical interviewer and test question creator. Return only valid JSON array, no markdown, no explanations.'
              },
              {
                role: 'user',
                content: prompt
              }
            ],
            temperature: 0.7,
            max_tokens: 2048
          })
        })

        if (response.ok) {
          const data = await response.json()
          text = data.choices?.[0]?.message?.content || ''
          modelUsed = 'groq/llama-3.3-70b-versatile'
          console.log('✅ Groq succeeded for test generation')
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
            topP: 0.9,
            topK: 40,
            maxOutputTokens: 2048,
          }
        })

        const result = await model.generateContent(prompt)
        const response = await result.response
        text = response.text()
        modelUsed = 'gemini/gemini-2.0-flash'
        console.log('✅ Gemini succeeded for test generation')
      } catch (geminiError) {
        console.error('❌ Gemini TIER 2 also failed:', geminiError)
        throw new Error('All AI providers failed for test generation')
      }
    }

    // Parse AI response
    let jsonText = text.trim()
    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '')
    } else if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '')
    }

    const aiQuestions = JSON.parse(jsonText)

    // Validate and clean questions
    return aiQuestions.map((q: any, index: number) => ({
      id: q.id || `ai_q_${Date.now()}_${index}`,
      type: q.type || 'mcq',
      question: q.question || '',
      options: q.type === 'mcq' ? (q.options || []).slice(0, 4) : undefined,
      correctAnswer: q.type === 'mcq' ? (q.correctAnswer || 0) : undefined,
      testCases: q.type === 'coding' ? (q.testCases || []).slice(0, 3) : undefined,
      points: q.type === 'coding' ? 10 : 5 // Coding questions worth more points
    })).slice(0, count)

  } catch (error) {
    console.error('AI question generation failed:', error)
    // Fallback to template questions
    return generateTemplateQuestions(role, difficulty, type, count)
  }
}

// Fallback template questions
async function generateTemplateQuestions(role: string, difficulty: string, type: string, count: number) {
  const generateMCQQuestions = (role: string, difficulty: string, count: number) => {
    const questionTemplates = {
      "Frontend Developer": {
        junior: [
          {
            question: "What is the purpose of the 'key' prop in React?",
            options: [
              "To uniquely identify elements in a list",
              "To encrypt component data",
              "To set component priority",
              "To define component styling",
            ],
            correctAnswer: 0,
          },
          {
            question: "Which CSS property is used to make text bold?",
            options: ["font-style", "font-weight", "text-decoration", "font-size"],
            correctAnswer: 1,
          },
        ],
        mid: [
          {
            question: "What is the virtual DOM in React?",
            options: [
              "A JavaScript representation of the real DOM",
              "A browser API for DOM manipulation",
              "A CSS framework for styling",
              "A database for storing component state",
            ],
            correctAnswer: 0,
          },
          {
            question: "Which hook is used for side effects in React?",
            options: ["useState", "useEffect", "useContext", "useReducer"],
            correctAnswer: 1,
          },
        ],
        senior: [
          {
            question: "What is the difference between useMemo and useCallback?",
            options: [
              "useMemo memoizes values, useCallback memoizes functions",
              "useMemo is for state, useCallback is for effects",
              "They are identical in functionality",
              "useMemo is deprecated, useCallback is preferred",
            ],
            correctAnswer: 0,
          },
        ],
      },
    }

    const templates =
      questionTemplates[role as keyof typeof questionTemplates]?.[
        difficulty as keyof (typeof questionTemplates)["Frontend Developer"]
      ] || []

    return templates.slice(0, count).map((template, index) => ({
      id: `template_q_${Date.now()}_${index}`,
      type: "mcq",
      points: 5,
      ...template,
    }))
  }

  const generateCodingQuestions = (role: string, difficulty: string, count: number) => {
    const codingTemplates = {
      "Frontend Developer": {
        junior: [
          {
            question: "Write a function that takes an array of numbers and returns the sum of all even numbers.",
            testCases: [
              { input: "[1, 2, 3, 4, 5, 6]", output: "12" },
              { input: "[1, 3, 5]", output: "0" },
            ],
          },
        ],
        mid: [
          {
            question: "Implement a function that debounces another function call.",
            testCases: [{ input: "debounce(fn, 100)", output: "Function that delays execution by 100ms" }],
          },
        ],
        senior: [
          {
            question: "Create a custom React hook that manages localStorage with automatic JSON serialization.",
            testCases: [{ input: "useLocalStorage('key', defaultValue)", output: "[value, setValue] tuple" }],
          },
        ],
      },
    }

    const templates =
      codingTemplates[role as keyof typeof codingTemplates]?.[
        difficulty as keyof (typeof codingTemplates)["Frontend Developer"]
      ] || []

    return templates.slice(0, count).map((template, index) => ({
      id: `template_c_${Date.now()}_${index}`,
      type: "coding",
      points: 10,
      ...template,
    }))
  }

  let questions: any[] = []

  if (type === "mcq" || type === "both") {
    questions = [
      ...questions,
      ...generateMCQQuestions(role, difficulty, Math.ceil(count / (type === "both" ? 2 : 1))),
    ]
  }

  if (type === "coding" || type === "both") {
    questions = [
      ...questions,
      ...generateCodingQuestions(role, difficulty, Math.ceil(count / (type === "both" ? 2 : 1))),
    ]
  }

  // Simulate processing delay
  await new Promise((resolve) => setTimeout(resolve, 500))

  return questions
}
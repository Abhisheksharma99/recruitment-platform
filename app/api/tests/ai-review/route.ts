import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import { GoogleGenerativeAI } from "@google/generative-ai"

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
  try {
    // CRITICAL SECURITY: Only authenticated users with proper roles can use AI review
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized or no tenant" }, { status: 401 })
    }

    // Only admins, recruiters, and super_admins can use AI review
    if (!["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden - Insufficient permissions" }, { status: 403 })
    }
    
    const body = await request.json()
    const { submission, questions, role } = body

    if (!submission || !questions || !role) {
      return NextResponse.json({ error: "Missing required data" }, { status: 400 })
    }

    // Check tenant token balance
    const tokenInfo = await getTenantTokenInfo(user.tenantId)
    
    if (tokenInfo.remainingTokens <= 0) {
      return NextResponse.json({ 
        error: "No AI tokens remaining. Please contact support to upgrade your plan or wait for monthly reset.",
        tokenInfo,
        resetDate: tokenInfo.resetDate
      }, { status: 402 })
    }
    
    // Estimate tokens needed (roughly 300-500 tokens per review)
    const estimatedTokensNeeded = 400
    
    if (tokenInfo.remainingTokens < estimatedTokensNeeded) {
      return NextResponse.json({ 
        error: `Insufficient tokens for AI review. Estimated ${estimatedTokensNeeded} tokens needed, only ${tokenInfo.remainingTokens} remaining.`,
        tokenInfo,
        resetDate: tokenInfo.resetDate,
        estimatedTokensNeeded
      }, { status: 402 })
    }

    const aiReview = await generateAIReview(submission, questions, role)
    
    // Estimate tokens used (rough calculation: ~4 chars per token)
    const promptLength = 800 + JSON.stringify(submission).length + JSON.stringify(questions).length
    const responseLength = JSON.stringify(aiReview).length
    const totalTokensUsed = Math.ceil((promptLength + responseLength) / 4)

    // Update tenant token usage
    try {
      await updateTenantTokenUsage(
        user.tenantId,
        totalTokensUsed,
        'test_ai_review',
        {
          candidateName: submission.candidateName,
          role,
          testType: submission.testType,
          questionCount: questions.length
        }
      )
    } catch (tokenError) {
      console.error('Error updating token usage:', tokenError)
      // Continue with result even if token update fails
    }

    return NextResponse.json({
      review: aiReview,
      tokensUsed: totalTokensUsed,
      modelUsed: aiReview.modelUsed || 'unknown'
    })
  } catch (error) {
    console.error("Error generating AI review:", error)
    return NextResponse.json({ error: "Failed to generate AI review" }, { status: 500 })
  }
}

async function generateAIReview(submission: any, questions: any[], role: string) {
  try {
    let modelUsed = 'unknown'

    // Build detailed context
    const candidateInfo = `
Candidate: ${submission.candidateName}
Role: ${role}
Test Type: ${submission.testType}
Difficulty: ${submission.difficulty}
Time Spent: ${submission.timeSpent} minutes
Total Questions: ${questions.length}
`

    let questionsAndAnswers = ""
    console.log(questions)
    questions.forEach((question, index) => {
      const answer = submission.answers[question.id]
      
      questionsAndAnswers += `
Question ${index + 1} (${question.type.toUpperCase()}):
${question.question}

${question.type === 'mcq' ? `
Options:
${question.options?.map((opt: string, i: number) => `${i + 1}. ${opt}`).join('\n')}
Correct Answer: ${question.correctAnswer !== undefined ? question.options?.[question.correctAnswer] : 'N/A'}
Candidate's Answer: ${answer !== undefined ? question.options?.[answer] || 'N/A' : 'Not answered'}
` : `
Candidate's Code:
${answer?.answer || 'Not provided'}
`}
`
    })

    const prompt = `You are an expert technical interviewer reviewing a candidate's test submission. Provide a comprehensive, fair, and constructive analysis.

${candidateInfo}

Questions and Answers:
${questionsAndAnswers}

Provide a detailed review with:
1. Overall performance assessment
2. Strengths demonstrated
3. Areas for improvement
4. Suggested score out of 100 (be fair and consistent)
5. Interview recommendations
6. Constructive feedback for the candidate

Be objective, professional, and consider the role level and difficulty. Focus on both correctness and problem-solving approach.

Return JSON format:
{
  "overallAssessment": "Brief summary of candidate's performance",
  "suggestedScore": 75,
  "strengths": ["Strength 1", "Strength 2"],
  "areasForImprovement": ["Area 1", "Area 2"],
  "detailedFeedback": "Comprehensive feedback paragraph",
  "interviewRecommendations": ["Focus area 1", "Focus area 2"],
  "nextSteps": "Recommendation for next steps in hiring process"
}`

    let text = ''

    // TIER 1: Try Groq (Free/cheap, fast) - llama-3.3-70b-versatile for test review
    if (process.env.GROQ_API_KEY) {
      try {
        console.log('🚀 TIER 1: Trying Groq (llama-3.3-70b-versatile) for test review...')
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
                content: 'You are an expert technical interviewer. Return only valid JSON, no markdown, no explanations.'
              },
              {
                role: 'user',
                content: prompt
              }
            ],
            temperature: 0.3,
            max_tokens: 1024
          })
        })

        if (response.ok) {
          const data = await response.json()
          text = data.choices?.[0]?.message?.content || ''
          modelUsed = 'groq/llama-3.3-70b-versatile'
          console.log('✅ Groq succeeded for test review')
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
            temperature: 0.3,
            topP: 0.9,
            topK: 30,
            maxOutputTokens: 1024,
          }
        })

        const result = await model.generateContent(prompt)
        const response = await result.response
        text = response.text()
        modelUsed = 'gemini/gemini-2.0-flash'
        console.log('✅ Gemini succeeded for test review')
      } catch (geminiError) {
        console.error('❌ Gemini TIER 2 also failed:', geminiError)
        throw new Error('All AI providers failed for test review')
      }
    }

    // Parse AI response
    let jsonText = text.trim()
    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '')
    } else if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '')
    }

    const aiReview = JSON.parse(jsonText)

    // Validate and clean the response
    return {
      overallAssessment: aiReview.overallAssessment || "Assessment completed",
      suggestedScore: Math.max(0, Math.min(100, aiReview.suggestedScore || 50)),
      strengths: Array.isArray(aiReview.strengths) ? aiReview.strengths.slice(0, 5) : [],
      areasForImprovement: Array.isArray(aiReview.areasForImprovement) ? aiReview.areasForImprovement.slice(0, 5) : [],
      detailedFeedback: aiReview.detailedFeedback || "Review completed successfully",
      interviewRecommendations: Array.isArray(aiReview.interviewRecommendations) ? aiReview.interviewRecommendations.slice(0, 5) : [],
      nextSteps: aiReview.nextSteps || "Proceed with standard evaluation process",
      modelUsed
    }

  } catch (error) {
    console.error('AI review generation failed:', error)
    throw new Error('Failed to generate AI review')
  }
}
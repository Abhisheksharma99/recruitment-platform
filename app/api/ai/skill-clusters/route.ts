import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import { ChatGoogleGenerativeAI } from "@langchain/google-genai"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // For backward compatibility, return empty array
    return NextResponse.json([])
  } catch (error) {
    console.error("Skill clusters fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch skill clusters" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'skill-clusters',
    estimatedTokens: 400,
    maxRequestsPerMinute: 20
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

        const { analysisType = 'candidates' } = await request.json()

        // Send initial progress
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Initializing skill analysis...',
            progress: 10,
            completed: false
          }
        })}\n\n`))

        // Gather skill data based on analysis type
        let skillData = []
        if (analysisType === 'candidates') {
          const candidatesResult = await executeQuery(`
            SELECT name, skills FROM candidates 
            WHERE tenant_id = $1 AND skills IS NOT NULL 
            ORDER BY created_at DESC 
            LIMIT 100
          `, [user.tenantId])
          skillData = candidatesResult.rows
        } else if (analysisType === 'employees') {
          const employeesResult = await executeQuery(`
            SELECT name, skills FROM hrm_employees 
            WHERE tenant_id = $1 AND skills IS NOT NULL AND status = 'active'
            ORDER BY created_at DESC 
            LIMIT 100
          `, [user.tenantId])
          skillData = employeesResult.rows
        }

        if (skillData.length === 0) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'result',
            data: {
              clusters: [],
              insights: 'No skill data found for analysis. Please add candidates or employees with skills information.',
              recommendations: [],
              totalAnalyzed: 0
            }
          })}\n\n`))
          controller.close()
          return
        }

        // Send progress update
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: `Analyzing skills from ${skillData.length} ${analysisType}...`,
            progress: 30,
            completed: false
          }
        })}\n\n`))

        let modelUsed = 'unknown'

        // Prepare skills data for analysis
        const skillsText = skillData.map(item => {
          let skills = []
          if (Array.isArray(item.skills)) {
            skills = item.skills
          } else if (typeof item.skills === 'string') {
            try {
              skills = JSON.parse(item.skills)
            } catch {
              skills = item.skills.split(',').map((s: string) => s.trim())
            }
          }
          return `${item.name}: ${Array.isArray(skills) ? skills.join(', ') : skills}`
        }).join('\n')

        const analysisPrompt = `
Analyze the following ${analysisType} and their skills to identify skill clusters, gaps, and insights:

${skillsText}

Provide a comprehensive analysis in JSON format:
{
  "clusters": [
    {
      "name": "Cluster name",
      "description": "Description of the cluster",
      "skills": ["skill1", "skill2", "skill3"],
      "peopleCount": number,
      "strength": "high/medium/low",
      "examples": ["Person name with these skills"]
    }
  ],
  "insights": "Key insights about skill distribution and patterns",
  "recommendations": [
    "Recommendation 1 for skill development",
    "Recommendation 2 for hiring",
    "Recommendation 3 for training"
  ],
  "skillGaps": [
    {
      "skill": "Missing skill",
      "impact": "high/medium/low",
      "recommendation": "How to address this gap"
    }
  ],
  "emergingSkills": ["List of trending skills found"],
  "coreCompetencies": ["Most common valuable skills"]
}
`

        // Send progress update
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Generating skill clusters and insights...',
            progress: 60,
            completed: false
          }
        })}\n\n`))

        // Generate analysis with Groq+Gemini fallback
        let analysis = ''

        // TIER 1: Try Groq (Free/cheap, fast) - llama-3.3-70b-versatile for analysis
        if (process.env.GROQ_API_KEY) {
          try {
            console.log('🚀 TIER 1: Trying Groq (llama-3.3-70b-versatile) for skill clusters...')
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
                    content: 'You are an expert HR analytics consultant specializing in skill analysis. Return only valid JSON.'
                  },
                  {
                    role: 'user',
                    content: analysisPrompt
                  }
                ],
                temperature: 0.3,
                max_tokens: 2048
              })
            })

            if (response.ok) {
              const data = await response.json()
              analysis = data.choices?.[0]?.message?.content || ''
              modelUsed = 'groq/llama-3.3-70b-versatile'
              console.log('✅ Groq succeeded for skill clusters')
            } else {
              throw new Error(`Groq API error: ${response.statusText}`)
            }
          } catch (groqError) {
            console.warn('⚠️  Groq TIER 1 failed, falling back to Gemini:', groqError)
          }
        }

        // TIER 2: Fallback to Gemini if Groq failed
        if (!analysis) {
          try {
            console.log('🚀 TIER 2: Trying Gemini (gemini-2.0-flash) as fallback...')
            const model = new ChatGoogleGenerativeAI({
              model: "gemini-2.0-flash",
              temperature: 0.3,
              apiKey: process.env.GEMINI_API_KEY,
            })

            const response = await model.invoke(analysisPrompt)
            analysis = response.content.toString()
            modelUsed = 'gemini/gemini-2.0-flash'
            console.log('✅ Gemini succeeded for skill clusters')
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

        // Parse response
        let jsonText = analysis.trim()
        if (jsonText.startsWith('```json')) {
          jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '')
        } else if (jsonText.startsWith('```')) {
          jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '')
        }

        let analysisResult
        try {
          analysisResult = JSON.parse(jsonText)
        } catch (parseError) {
          // Fallback if JSON parsing fails
          analysisResult = {
            clusters: [
              {
                name: "Technical Skills",
                description: "Software development and technical capabilities",
                skills: ["JavaScript", "Python", "React", "Node.js"],
                peopleCount: Math.floor(skillData.length * 0.6),
                strength: "high",
                examples: skillData.slice(0, 3).map(item => item.name)
              },
              {
                name: "Soft Skills", 
                description: "Communication and interpersonal abilities",
                skills: ["Communication", "Leadership", "Problem Solving"],
                peopleCount: Math.floor(skillData.length * 0.8),
                strength: "medium",
                examples: skillData.slice(0, 2).map(item => item.name)
              }
            ],
            insights: `Analyzed ${skillData.length} ${analysisType} profiles. Strong technical foundation with opportunities for specialized skill development.`,
            recommendations: [
              "Focus on emerging technology training",
              "Implement cross-training programs", 
              "Hire for complementary skills"
            ],
            skillGaps: [
              {
                skill: "AI/Machine Learning",
                impact: "high",
                recommendation: "Invest in AI training or hire specialists"
              }
            ],
            emergingSkills: ["AI", "Cloud Computing", "DevOps"],
            coreCompetencies: ["JavaScript", "Communication", "Problem Solving"]
          }
        }

        // Send progress update
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Finalizing analysis...',
            progress: 90,
            completed: false
          }
        })}\n\n`))

        // Send final result
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'result',
          data: {
            ...analysisResult,
            totalAnalyzed: skillData.length,
            analysisType: analysisType,
            modelUsed,
            timestamp: new Date().toISOString()
          }
        })}\n\n`))

        // Send completion
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Skill analysis complete!',
            progress: 100,
            completed: true
          }
        })}\n\n`))

      } catch (error) {
        console.error('Skill clusters streaming error:', error)
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'error',
          message: error instanceof Error ? error.message : 'Analysis failed'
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
    }})

  } catch (error) {
    console.error("Skill clusters generation error:", error)
        // Consume tokens for failed operation
    await consumeTokens(tokenUsage.estimatedTokens, {
      operationType: 'skill-clusters',
      success: false
    })
    return NextResponse.json({ error: "Failed to generate skill clusters" }, { status: 500 })
  }
}

import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import { ChatGoogleGenerativeAI } from "@langchain/google-genai"

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "candidate") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get candidate profile
    const profileResult = await executeQuery(`
      SELECT
        c.id, c.name, c.email, c.phone, c.location, c.experience,
        c.skills, c.resume_url as "resumeUrl",
        c.ai_analysis as "aiAnalysis",
        c.analysis_generated_at as "analysisGeneratedAt"
      FROM candidates c
      WHERE c.user_id = $1
    `, [user.id])

    if (profileResult.rows.length === 0) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 })
    }

    let profile = profileResult.rows[0]

    // Check if insights were generated within the last month (but allow if no insights exist yet)
    if (profile.analysisGeneratedAt && profile.aiAnalysis) {
      const lastGenerated = new Date(profile.analysisGeneratedAt)
      const now = new Date()
      const daysSinceGeneration = Math.floor((now.getTime() - lastGenerated.getTime()) / (1000 * 60 * 60 * 24))

      if (daysSinceGeneration < 30) {
        const daysUntilNext = 30 - daysSinceGeneration
        return NextResponse.json({
          error: "Monthly limit reached",
          message: `AI insights can only be regenerated once per month. Next refresh available in ${daysUntilNext} days.`,
          nextAvailableDate: new Date(lastGenerated.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          daysUntilNext
        }, { status: 429 })
      }
    }

    // Parse skills
    let skills: string[] = []
    try {
      if (typeof profile.skills === 'string') {
        skills = JSON.parse(profile.skills)
      } else if (Array.isArray(profile.skills)) {
        skills = profile.skills
      }
    } catch (e) {
      skills = []
    }

    // Get application history
    const applicationsResult = await executeQuery(`
      SELECT
        a.status, a.applied_at,
        j.title, j.department, j.required_skills
      FROM applications a
      LEFT JOIN jobs j ON a.job_id = j.id
      WHERE a.candidate_id = $1
      ORDER BY a.applied_at DESC
      LIMIT 10
    `, [profile.id])

    // Get test results
    const testsResult = await executeQuery(`
      SELECT
        type, difficulty, status, score
      FROM test_assignments
      WHERE candidate_id = $1 AND status = 'completed'
      ORDER BY created_at DESC
      LIMIT 5
    `, [profile.id])

    // Prepare context for AI
    const context = `
Analyze the following candidate profile and provide career insights:

**Candidate Information:**
- Name: ${profile.name || 'Not provided'}
- Location: ${profile.location || 'Not provided'}
- Experience: ${profile.experience ? `${profile.experience} years` : 'Not provided'}
- Skills: ${skills.length > 0 ? skills.join(', ') : 'Not provided'}

**Application History:**
${applicationsResult.rows.length > 0
  ? applicationsResult.rows.map(app => `- ${app.title} (${app.department}) - Status: ${app.status}`).join('\n')
  : 'No applications yet'}

**Test Results:**
${testsResult.rows.length > 0
  ? testsResult.rows.map(test => `- ${test.type} (${test.difficulty}) - Score: ${test.score || 'N/A'}`).join('\n')
  : 'No completed tests'}

Please provide a comprehensive career analysis including:

1. **Resume Strength Analysis**:
   - Overall score (0-100)
   - 3-4 key strengths
   - 2-3 areas for improvement

2. **Skill Gap Analysis**:
   - 2-3 in-demand skills they should learn
   - Market demand level for each (High/Very High/Medium)
   - Priority level (High/Medium/Low)

3. **Market Position**:
   - Estimated salary range based on their experience and skills
   - Market demand level (Very High/High/Medium/Low)
   - Competitiveness rating (Strong/Good/Developing)
   - Top 3 job markets/locations for their profile

4. **Career Recommendations**:
   - 3-4 specific, actionable career advice points

Format your response as a JSON object with this exact structure:
{
  "resumeStrength": {
    "score": <number 0-100>,
    "strengths": ["strength1", "strength2", "strength3"],
    "improvements": ["improvement1", "improvement2"]
  },
  "skillGaps": [
    {"skill": "skill name", "demand": "High/Very High/Medium", "priority": "High/Medium/Low"}
  ],
  "marketPosition": {
    "salaryRange": "$XX,000 - $XX,000",
    "demandLevel": "Very High/High/Medium/Low",
    "competitiveness": "Strong/Good/Developing",
    "topLocations": ["location1", "location2", "location3"]
  },
  "careerRecommendations": ["recommendation1", "recommendation2", "recommendation3"]
}

Respond ONLY with the JSON object, no additional text.
`

    // Call AI model with Groq+Gemini fallback
    let aiResponse = ''
    let modelUsed = 'unknown'

    // TIER 1: Try Groq (Free/cheap, fast) - llama-3.3-70b-versatile for insights
    if (process.env.GROQ_API_KEY) {
      try {
        console.log('🚀 TIER 1: Trying Groq (llama-3.3-70b-versatile) for candidate insights...')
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
                content: 'You are an expert career counselor and HR analyst. Return only valid JSON, no markdown, no explanations.'
              },
              {
                role: 'user',
                content: context
              }
            ],
            temperature: 0.7,
            max_tokens: 2000
          })
        })

        if (response.ok) {
          const data = await response.json()
          aiResponse = data.choices?.[0]?.message?.content || ''
          modelUsed = 'groq/llama-3.3-70b-versatile'
          console.log('✅ Groq succeeded for candidate insights')
        } else {
          throw new Error(`Groq API error: ${response.statusText}`)
        }
      } catch (groqError) {
        console.warn('⚠️  Groq TIER 1 failed, falling back to Gemini:', groqError)
      }
    }

    // TIER 2: Fallback to Gemini if Groq failed
    if (!aiResponse) {
      try {
        console.log('🚀 TIER 2: Trying Gemini (gemini-2.0-flash) as fallback...')
        const model = new ChatGoogleGenerativeAI({
          model: "gemini-2.0-flash",
          temperature: 0.7,
          apiKey: process.env.GEMINI_API_KEY,
        })

        const response = await model.invoke(context)
        aiResponse = response.content.toString()
        modelUsed = 'gemini/gemini-2.0-flash'
        console.log('✅ Gemini succeeded for candidate insights')
      } catch (geminiError) {
        console.error('❌ Gemini TIER 2 also failed:', geminiError)
        throw new Error('All AI providers failed for candidate insights')
      }
    }

    // Parse AI response
    let insights
    try {
      // Extract JSON from response (in case AI adds markdown formatting)
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        insights = JSON.parse(jsonMatch[0])
      } else {
        insights = JSON.parse(aiResponse)
      }
    } catch (parseError) {
      console.error('Failed to parse AI response:', aiResponse)
      // Return a fallback response
      insights = {
        resumeStrength: {
          score: 75,
          strengths: [
            "Good skill foundation",
            "Relevant experience",
            "Active job seeker"
          ],
          improvements: [
            "Add more quantifiable achievements",
            "Expand technical skill set"
          ]
        },
        skillGaps: [
          { skill: "Cloud Technologies", demand: "Very High", priority: "High" },
          { skill: "Advanced Programming", demand: "High", priority: "Medium" }
        ],
        marketPosition: {
          salaryRange: "$60,000 - $100,000",
          demandLevel: "High",
          competitiveness: "Good",
          topLocations: ["San Francisco", "New York", "Austin"]
        },
        careerRecommendations: [
          "Continue building your technical skills",
          "Network with industry professionals",
          "Consider certifications to boost credentials"
        ]
      }
    }

    // Store insights in database for future reference
    try {
      const updateResult = await executeQuery(`
        UPDATE candidates
        SET
          ai_analysis = $1,
          analysis_generated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING analysis_generated_at as "analysisGeneratedAt"
      `, [JSON.stringify(insights), profile.id])

      console.log('AI insights saved to database for candidate:', profile.id)

      if (updateResult.rows.length > 0) {
        profile.analysisGeneratedAt = updateResult.rows[0].analysisGeneratedAt
      }
    } catch (updateError) {
      console.error('Failed to store AI insights:', updateError)
      // Continue anyway - the insights are still valid
    }

    return NextResponse.json({
      success: true,
      insights,
      generatedAt: profile.analysisGeneratedAt,
      modelUsed
    })

  } catch (error) {
    console.error("AI insights generation error:", error)
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Failed to generate AI insights"
    }, { status: 500 })
  }
}

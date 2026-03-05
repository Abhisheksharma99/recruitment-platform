import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { ChatGoogleGenerativeAI } from "@langchain/google-genai"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const department = searchParams.get('department') || 'all'

    // Tenant filtering
    let tenantCondition = ""
    const queryParams: any[] = []
    if (user.role === "admin" && user.tenantId) {
      tenantCondition = " AND u.tenant_id = $1"
      queryParams.push(user.tenantId)
    }

    // Get employees with their skills and current job requirements
    const employeesQuery = `
      SELECT 
        u.id,
        u.name,
        u.email,
        u.department,
        u.title,
        ep.job_title as "jobTitle",
        ep.job_level as "jobLevel",
        ep.skills,
        ep.department_id as "departmentId",
        d.name as "departmentName"
      FROM users u
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id
      LEFT JOIN departments d ON ep.department_id = d.id
      WHERE u.role IN ('admin', 'recruiter', 'candidate')
        AND (ep.employment_status IS NULL OR ep.employment_status = 'active')
        ${department !== 'all' ? 'AND (u.department = $' + (queryParams.length + 1) + ' OR d.name = $' + (queryParams.length + 1) + ')' : ''}
        ${tenantCondition}
      ORDER BY u.name
    `
    
    if (department !== 'all') {
      queryParams.push(department)
    }

    const employeesResult = await executeQuery(employeesQuery, queryParams)

    // Get job requirements from active jobs
    const jobsQuery = `
      SELECT 
        j.id,
        j.title,
        j.department,
        j.required_skills as "requiredSkills",
        j.status
      FROM jobs j
      WHERE j.status IN ('active', 'published')
        ${user.role === 'admin' && user.tenantId ? 'AND j.tenant_id = $1' : ''}
        ${department !== 'all' ? 'AND j.department = $' + (user.role === 'admin' ? '2' : '1') : ''}
    `
    
    const jobsQueryParams = []
    if (user.role === 'admin' && user.tenantId) {
      jobsQueryParams.push(user.tenantId)
    }
    if (department !== 'all') {
      jobsQueryParams.push(department)
    }

    const jobsResult = await executeQuery(jobsQuery, jobsQueryParams)

    // Helper function to safely parse JSON
    const safeJsonParse = (value: any) => {
      if (!value) return []
      if (Array.isArray(value)) return value
      if (typeof value === 'string') {
        try {
          return JSON.parse(value)
        } catch (e) {
          return []
        }
      }
      return []
    }

    // Process data to identify skill gaps
    const employees = employeesResult.rows.map(emp => ({
      id: emp.id,
      name: emp.name,
      email: emp.email,
      department: emp.departmentName || emp.department || 'Unknown',
      title: emp.jobTitle || emp.title || 'No Title',
      jobLevel: emp.jobLevel || 'junior',
      skills: safeJsonParse(emp.skills)
    }))

    const jobs = jobsResult.rows.map(job => ({
      id: job.id,
      title: job.title,
      department: job.department,
      requiredSkills: safeJsonParse(job.requiredSkills),
      status: job.status
    }))

    // Analyze skill gaps
    const skillGaps = []
    
    for (const employee of employees) {
      // Find relevant jobs for this employee's department
      const relevantJobs = jobs.filter(job => 
        !job.department || job.department === employee.department
      )
      
      if (relevantJobs.length === 0) continue

      // Combine all required skills from relevant jobs
      const allRequiredSkills = new Set()
      relevantJobs.forEach(job => {
        job.requiredSkills.forEach((skill: any) => {
          if (typeof skill === 'string') {
            allRequiredSkills.add(skill)
          } else if (skill.name) {
            allRequiredSkills.add(skill.name)
          }
        })
      })

      // Analyze gaps for this employee
      const gaps = []
      const employeeSkillMap = new Map()
      
      employee.skills.forEach((skill: any) => {
        const skillName = typeof skill === 'string' ? skill : skill.skill || skill.name
        const skillLevel = typeof skill === 'object' ? (skill.level || skill.proficiency || 1) : 1
        if (skillName) {
          employeeSkillMap.set(skillName.toLowerCase(), skillLevel)
        }
      })

      allRequiredSkills.forEach(requiredSkill => {
        const skillName = requiredSkill as string
        const currentLevel = employeeSkillMap.get(skillName.toLowerCase()) || 0
        const requiredLevel = 3 // Default required level
        
        if (currentLevel < requiredLevel) {
          gaps.push({
            skill: skillName,
            currentLevel,
            requiredLevel,
            priority: currentLevel === 0 ? 'high' : (currentLevel < 2 ? 'medium' : 'low')
          })
        }
      })

      if (gaps.length > 0) {
        skillGaps.push({
          id: `gap_${employee.id}_${Date.now()}`,
          employeeId: employee.id,
          employeeName: employee.name,
          jobId: relevantJobs[0]?.id || 'general',
          jobTitle: relevantJobs[0]?.title || 'General Role',
          gaps,
          recommendations: generateRecommendations(gaps),
          createdAt: new Date().toISOString()
        })
      }
    }

    return NextResponse.json(skillGaps)
  } catch (error) {
    console.error("Skill gaps fetch error:", error)
    return NextResponse.json({ 
      error: "Failed to analyze skill gaps",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// Generate recommendations based on skill gaps
function generateRecommendations(gaps: any[]) {
  const recommendations = []
  
  const highPriorityGaps = gaps.filter(gap => gap.priority === 'high')
  const mediumPriorityGaps = gaps.filter(gap => gap.priority === 'medium')
  
  if (highPriorityGaps.length > 0) {
    recommendations.push(`Immediate training needed in: ${highPriorityGaps.map(g => g.skill).join(', ')}`)
  }
  
  if (mediumPriorityGaps.length > 0) {
    recommendations.push(`Consider skill development in: ${mediumPriorityGaps.map(g => g.skill).join(', ')}`)
  }
  
  recommendations.push("Regular skill assessments and continuous learning programs")
  
  return recommendations
}

// POST endpoint to generate AI-powered skill gap analysis
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { 
      department = 'all',
      analysisType = 'comprehensive',
      customPrompt = '',
      focusAreas = [],
      timeHorizon = '6months',
      specificQuestions = []
    } = await request.json()
    
    let modelUsed = 'unknown'

    // Fetch current data
    const getRequest = new Request(request.url + `?department=${department}`)
    const skillGapsResponse = await GET(getRequest)
    const skillGapsData = await skillGapsResponse.json()

    // Build comprehensive prompt based on analysis type
    const prompts = {
      comprehensive: `Provide a comprehensive skill gap analysis covering all aspects: trends, critical gaps, training needs, strategic implications, and actionable recommendations.`,
      
      trends: `Focus on identifying emerging skill trends, skills becoming obsolete, future skill requirements, and how the skill landscape is evolving in the industry.`,
      
      strategic: `Provide strategic workforce planning insights: how skill gaps affect business objectives, strategic hiring vs training decisions, long-term competitive advantages, and organizational capability building.`,
      
      training: `Focus specifically on training and development: prioritized training programs, skill development pathways, budget allocation recommendations, training ROI predictions, and learning strategies.`,
      
      hiring: `Analyze hiring strategy implications: which roles to prioritize for external hiring, skills to acquire externally vs develop internally, talent acquisition strategies, and recruitment planning.`,
      
      performance: `Examine how skill gaps impact performance: productivity implications, business risk assessment, performance bottlenecks, and measurable impact on organizational outcomes.`
    }

    const basePrompt = prompts[analysisType as keyof typeof prompts] || prompts.comprehensive

    let aiPrompt = `
As an expert HR analytics consultant, analyze the following skill gap data for ${department === 'all' ? 'the entire organization' : `the ${department} department`}.

**Context & Data:**
${JSON.stringify(skillGapsData, null, 2)}

**Analysis Type:** ${analysisType}
**Time Horizon:** ${timeHorizon}
**Focus Areas:** ${focusAreas.join(', ') || 'General analysis'}

**Primary Objective:** 
${basePrompt}

**Specific Requirements:**
${specificQuestions.length > 0 ? specificQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n') : 'General comprehensive analysis'}

${customPrompt ? `\n**Additional Focus:**\n${customPrompt}` : ''}

**Please provide your analysis in the following format:**

# ${analysisType === 'comprehensive' ? 'Comprehensive' : analysisType.charAt(0).toUpperCase() + analysisType.slice(1)} Skill Gap Analysis

## Executive Summary
[Brief overview of key findings and recommendations]

## Current Situation Analysis
[Detailed analysis of current skill gaps]

## ${analysisType === 'trends' ? 'Trend Analysis' : analysisType === 'strategic' ? 'Strategic Implications' : analysisType === 'training' ? 'Training Recommendations' : analysisType === 'hiring' ? 'Hiring Strategy' : 'Performance Impact'}
[Type-specific detailed analysis]

## Priority Actions
[Ranked list of immediate actions needed]

## ${timeHorizon === '3months' ? 'Next 3 Months' : timeHorizon === '6months' ? 'Next 6 Months' : timeHorizon === '1year' ? 'Next Year' : 'Long-term'} Roadmap
[Timeline-specific recommendations]

${focusAreas.length > 0 ? `## Focus Area Deep Dive\n[Specific analysis for: ${focusAreas.join(', ')}]` : ''}

## Success Metrics & KPIs
[How to measure progress and success]

## Implementation Considerations
[Practical considerations for executing recommendations]

Ensure your analysis is:
- Data-driven and specific to the provided information
- Actionable with concrete next steps
- Prioritized by impact and feasibility
- Contextual to the ${timeHorizon} timeframe
- Focused on the specified analysis type: ${analysisType}
`

    let analysisContent = ''

    // TIER 1: Try Groq (Free/cheap, fast) - llama-3.3-70b-versatile for complex analysis
    if (process.env.GROQ_API_KEY) {
      try {
        console.log('🚀 TIER 1: Trying Groq (llama-3.3-70b-versatile) for skill gap analysis...')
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
                content: 'You are an expert HR analytics consultant specializing in workforce planning and skill development.'
              },
              {
                role: 'user',
                content: aiPrompt
              }
            ],
            temperature: 0.7,
            max_tokens: 3000
          })
        })

        if (response.ok) {
          const data = await response.json()
          analysisContent = data.choices?.[0]?.message?.content || ''
          modelUsed = 'groq/llama-3.3-70b-versatile'
          console.log('✅ Groq succeeded for skill gap analysis')
        } else {
          throw new Error(`Groq API error: ${response.statusText}`)
        }
      } catch (groqError) {
        console.warn('⚠️  Groq TIER 1 failed, falling back to Gemini:', groqError)
      }
    }

    // TIER 2: Fallback to Gemini if Groq failed
    if (!analysisContent) {
      try {
        console.log('🚀 TIER 2: Trying Gemini (gemini-2.0-flash) as fallback...')
        const model = new ChatGoogleGenerativeAI({
          model: "gemini-2.0-flash",
          temperature: 0.7,
          apiKey: process.env.GEMINI_API_KEY,
        })

        const result = await model.invoke(aiPrompt)
        analysisContent = result.content.toString()
        modelUsed = 'gemini/gemini-2.0-flash'
        console.log('✅ Gemini succeeded for skill gap analysis')
      } catch (geminiError) {
        console.error('❌ Gemini TIER 2 also failed:', geminiError)
        throw new Error('All AI providers failed for skill gap analysis')
      }
    }

    return NextResponse.json({
      analysis: analysisContent,
      skillGaps: skillGapsData,
      analysisType,
      focusAreas,
      timeHorizon,
      department,
      customPrompt,
      modelUsed,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('AI skill gap analysis error:', error)
    return NextResponse.json({ 
      error: "Failed to generate AI analysis",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

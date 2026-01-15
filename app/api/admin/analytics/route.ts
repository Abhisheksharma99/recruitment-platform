import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { ChatGoogleGenerativeAI } from "@langchain/google-genai"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({
        error: "Unauthorized. Admin access required.",
        code: "UNAUTHORIZED"
    }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const timeframe = searchParams.get("timeframe") || "30d"
    
    // Calculate date range based on timeframe
    const now = new Date()
    let candidateDateCondition = "1=1"
    let applicationDateCondition = "1=1"
    
    switch (timeframe) {
      case "7d":
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        candidateDateCondition = `c.created_at >= '${weekAgo.toISOString()}'`
        applicationDateCondition = `a.applied_at >= '${weekAgo.toISOString()}'`
        break
      case "30d":
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        candidateDateCondition = `c.created_at >= '${monthAgo.toISOString()}'`
        applicationDateCondition = `a.applied_at >= '${monthAgo.toISOString()}'`
        break
      case "90d":
        const quarterAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
        candidateDateCondition = `c.created_at >= '${quarterAgo.toISOString()}'`
        applicationDateCondition = `a.applied_at >= '${quarterAgo.toISOString()}'`
        break
      case "1y":
        const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000)
        candidateDateCondition = `c.created_at >= '${yearAgo.toISOString()}'`
        applicationDateCondition = `a.applied_at >= '${yearAgo.toISOString()}'`
        break
    }

    // Tenant filtering
    let candidateTenantCondition = ""
    let jobTenantCondition = ""
    let applicationTenantCondition = ""
    const queryParams: any[] = []
    if (user.role === "admin" && user.tenantId) {
      candidateTenantCondition = " AND c.tenant_id = $1"
      jobTenantCondition = " AND j.tenant_id = $1"
      applicationTenantCondition = " AND a.tenant_id = $1"
      queryParams.push(user.tenantId)
    }

    // Get basic metrics
    const [
      candidatesResult,
      jobsResult,
      applicationsResult,
      hiresResult
    ] = await Promise.all([
      // Total candidates
      executeQuery(`
        SELECT COUNT(*) as total,
               COUNT(CASE WHEN ${candidateDateCondition} THEN 1 END) as recent
        FROM candidates c
        WHERE 1=1 ${candidateTenantCondition}
      `, queryParams),
      
      // Total jobs by status
      executeQuery(`
        SELECT j.status, COUNT(*) as count
        FROM jobs j
        WHERE 1=1 ${jobTenantCondition}
        GROUP BY j.status
      `, queryParams),
      
      // Applications over time and by status
      executeQuery(`
        SELECT 
          DATE_TRUNC('month', a.applied_at) as month,
          a.status,
          COUNT(*) as count
        FROM applications a
        WHERE ${applicationDateCondition} ${applicationTenantCondition}
        GROUP BY DATE_TRUNC('month', a.applied_at), a.status
        ORDER BY month DESC
      `, queryParams),
      
      // Successful hires
      executeQuery(`
        SELECT COUNT(*) as total,
               COUNT(CASE WHEN ${applicationDateCondition} THEN 1 END) as recent,
               DATE_TRUNC('month', a.updated_at) as month,
               COUNT(*) as monthly_count
        FROM applications a
        WHERE a.status IN ('hired', 'offer_accepted') ${applicationTenantCondition}
        GROUP BY DATE_TRUNC('month', a.updated_at)
        ORDER BY month DESC
      `, queryParams)
    ])

    // Calculate key metrics
    const totalCandidates = parseInt(candidatesResult.rows[0]?.total || 0)
    
    const jobStatusCounts = jobsResult.rows.reduce((acc, row) => {
      acc[row.status] = parseInt(row.count)
      return acc
    }, {})

    const totalApplications = applicationsResult.rows.reduce((sum, row) => sum + parseInt(row.count), 0)
    const totalHires = parseInt(hiresResult.rows[0]?.total || 0)
    const recentHires = parseInt(hiresResult.rows[0]?.recent || 0)
    
    // Calculate hire rate
    const hireRate = totalApplications > 0 ? ((totalHires / totalApplications) * 100).toFixed(1) : 0

    // Get monthly application and hire trends
    const monthlyData = applicationsResult.rows.reduce((acc, row) => {
      const month = row.month
      if (!acc[month]) {
        acc[month] = { applications: 0, hired: 0 }
      }
      acc[month].applications += parseInt(row.count)
      
      if (row.status === 'hired' || row.status === 'offer_accepted') {
        acc[month].hired += parseInt(row.count)
      }
      
      return acc
    }, {})

    const applicationTrends = Object.entries(monthlyData).map(([month, data]: [string, any]) => ({
      month,
      applications: data.applications,
      hired: data.hired
    }))

    // Get department performance
    const departmentResult = await executeQuery(`
      SELECT 
        j.department,
        COUNT(DISTINCT a.id) as applications,
        COUNT(CASE WHEN a.status IN ('hired', 'offer_accepted') THEN 1 END) as hires,
        AVG(CASE WHEN a.status IN ('hired', 'offer_accepted') 
            THEN EXTRACT(days FROM a.updated_at - a.applied_at) END) as avg_time_to_hire
      FROM jobs j
      LEFT JOIN applications a ON j.id = a.job_id
      WHERE j.department IS NOT NULL ${jobTenantCondition}
      GROUP BY j.department
      ORDER BY applications DESC
    `, queryParams)

    const departmentPerformance = departmentResult.rows.map(row => ({
      department: row.department,
      applications: parseInt(row.applications),
      hires: parseInt(row.hires),
      hireRate: row.applications > 0 ? ((row.hires / row.applications) * 100).toFixed(1) : 0,
      avgTimeToHire: row.avg_time_to_hire ? Math.round(parseFloat(row.avg_time_to_hire)) : null
    }))

    // Get recent activity
    const recentActivityResult = await executeQuery(`
      SELECT 
        'application' as type,
        a.applied_at as timestamp,
        u.name as candidate_name,
        j.title as job_title
      FROM applications a
      LEFT JOIN users u ON a.candidate_id = u.id  
      LEFT JOIN jobs j ON a.job_id = j.id
      WHERE a.applied_at >= NOW() - INTERVAL '7 days' ${applicationTenantCondition}
      
      UNION ALL
      
      SELECT 
        'hire' as type,
        a.updated_at as timestamp,
        u.name as candidate_name,
        j.title as job_title
      FROM applications a
      LEFT JOIN users u ON a.candidate_id = u.id
      LEFT JOIN jobs j ON a.job_id = j.id  
      WHERE a.status IN ('hired', 'offer_accepted') 
        AND a.updated_at >= NOW() - INTERVAL '7 days' ${applicationTenantCondition}
      
      ORDER BY timestamp DESC
      LIMIT 10
    `, queryParams)

    // Calculate average time to hire
    const timeToHireResult = await executeQuery(`
      SELECT AVG(EXTRACT(days FROM a.updated_at - a.applied_at)) as avg_days
      FROM applications a
      WHERE a.status IN ('hired', 'offer_accepted') 
        AND ${applicationDateCondition} ${applicationTenantCondition}
    `, queryParams)

    const avgTimeToHire = timeToHireResult.rows[0]?.avg_days 
      ? Math.round(parseFloat(timeToHireResult.rows[0].avg_days))
      : 0

    // Prepare response
    const analytics = {
      keyMetrics: {
        totalApplications,
        totalCandidates,
        totalHires: recentHires,
        hireRate: parseFloat(hireRate as string),
        avgTimeToHire
      },
      applicationTrends,
      jobStatusData: [
        { name: "Active", value: jobStatusCounts.active || 0, color: "#10b981" },
        { name: "Paused", value: jobStatusCounts.paused || 0, color: "#f59e0b" },
        { name: "Closed", value: jobStatusCounts.closed || 0, color: "#6b7280" },
        { name: "Draft", value: jobStatusCounts.draft || 0, color: "#3b82f6" },
      ],
      departmentPerformance,
      recentActivity: recentActivityResult.rows,
      timeframe,
      generatedAt: new Date().toISOString()
    }

    return NextResponse.json(analytics)

  } catch (error) {
    console.error('Admin analytics error:', error)
    return NextResponse.json({
      error: "Failed to fetch analytics",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'analytics',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {

    const { action, prompt } = await request.json()

    if (action === "ai_insights" && prompt) {
      // Get current analytics data
      const analyticsResponse = await GET(request)
      const analyticsData = await analyticsResponse.json()

      const aiPrompt = `
      As an AI recruitment analytics expert, analyze the following recruitment data and provide actionable insights:

      ${JSON.stringify(analyticsData, null, 2)}

      User's specific question/request: ${prompt}

      Provide a comprehensive analysis with:
      1. Key insights and patterns identified
      2. Specific recommendations for improvement
      3. Potential issues or bottlenecks
      4. Strategic suggestions for optimization
      5. Predictions or forecasts where relevant

      Format your response in a clear, actionable manner that an HR manager would find valuable.
      `

      let result
      let modelUsed = 'unknown'

      // TIER 1: Try Groq (Free/cheap, fast) - llama-3.3-70b-versatile for complex reasoning
      if (process.env.GROQ_API_KEY) {
        try {
          console.log('🚀 TIER 1: Trying Groq (llama-3.3-70b-versatile) for analytics insights...')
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
                  content: 'You are an expert AI recruitment analytics consultant.'
                },
                {
                  role: 'user',
                  content: aiPrompt
                }
              ],
              temperature: 0.7,
              max_tokens: 2000
            })
          })

          if (response.ok) {
            const data = await response.json()
            result = { content: data.choices?.[0]?.message?.content || '' }
            modelUsed = 'groq/llama-3.3-70b-versatile'
            console.log('✅ Groq succeeded for analytics insights')
          } else {
            throw new Error(`Groq API error: ${response.statusText}`)
          }
        } catch (groqError) {
          console.warn('⚠️  Groq TIER 1 failed, falling back to Gemini:', groqError)
        }
      }

      // TIER 2: Fallback to Gemini if Groq failed
      if (!result) {
        try {
          console.log('🚀 TIER 2: Trying Gemini (gemini-2.5-flash) as fallback...')
          const model = new ChatGoogleGenerativeAI({
            model: "gemini-2.5-flash",
            temperature: 0.7,
            apiKey: process.env.GEMINI_API_KEY
          })
          result = await model.invoke(aiPrompt)
          modelUsed = 'gemini/gemini-2.5-flash'
          console.log('✅ Gemini succeeded for analytics insights')
        } catch (geminiError) {
          console.error('❌ Gemini TIER 2 also failed:', geminiError)
          throw new Error('All AI providers failed for analytics insights')
        }
      }

      // Consume tokens after successful generation
      await consumeTokens(500, {
        operationType: 'analytics',
        description: 'Generated AI insights for analytics data',
        metadata: { prompt, modelUsed }
      })

      return NextResponse.json({
        insights: result.content,
        timestamp: new Date().toISOString(),
        dataSnapshot: analyticsData,
        tokenUsage,
        modelUsed
      })
    }

    // Return error for unknown actions
    return NextResponse.json({
      error: "Invalid action",
      code: "INVALID_ACTION"
    }, { status: 400 })

  } catch (error) {
    console.error('AI insights error:', error)
    return NextResponse.json({
      error: "Failed to generate AI insights",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}
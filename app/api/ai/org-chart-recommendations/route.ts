import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user && !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // For backward compatibility, return empty array
    return NextResponse.json([])
  } catch (error) {
    console.error("Org chart recommendations fetch error:", error)
  }
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'org-chart-recommendations',
    estimatedTokens: 500,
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
        const body = await request.json()
        const { query } = body

        if (!query) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Query is required for org chart analysis'
          })}\n\n`))
          controller.close()
          return
        }

        // Send initial progress
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Initializing organizational analysis...',
            progress: 10,
            completed: false
          }
        })}\n\n`))

        // Import OrgChartAgent dynamically to avoid circular dependencies
        const { OrgChartAgent } = await import('@/lib/agents/org-chart-agent')
        const orgAgent = new OrgChartAgent(user.tenantId, user.id)
        
        // Send progress update
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Analyzing organizational structure...',
            progress: 30,
            completed: false
          }
        })}\n\n`))

        // Execute org chart analysis
        const analysisResult = await orgAgent.execute(query)
        
        if (!analysisResult.success) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: analysisResult.error || 'Organizational analysis failed'
          })}\n\n`))
          controller.close()
          return
        }

        // Send progress update
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Generating recommendations...',
            progress: 70,
            completed: false
          }
        })}\n\n`))

        // Send final result
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'result',
          data: {
            analysis: analysisResult.output,
            metadata: analysisResult.metadata,
            recommendations: analysisResult.data?.recommendations || [],
            timestamp: new Date().toISOString()
          }
        })}\n\n`))

        // Send completion
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Analysis complete!',
            progress: 100,
            completed: true
          }
        })}\n\n`))

      } catch (error) {
        console.error('Org chart analysis streaming error:', error)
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
    }
  })

  } catch (error) {
    console.error('Org chart recommendations API error:', error)
    return NextResponse.json(
      { error: 'Failed to generate org chart recommendations' },
      { status: 500 }
    )
  }
}

import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { CultureFitAgent } from "@/lib/agents/culture-fit-agent"
import { executeQuery } from "@/lib/db"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { requireFeature } from "@/lib/subscription-guard"

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'culture-fit-analysis',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  // Check feature access for culture fit scoring
  const featureDenied = await requireFeature(user.tenantId, "culture_fit_scoring")
  if (featureDenied) return featureDenied

  try {
  const encoder = new TextEncoder()
  
  // Create streaming response
  const stream = new ReadableStream({
    async start(controller) {
      try {

        const requestData = await request.json();
        const { query, candidateId, jobId } = requestData

        if (!query) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Query is required for culture fit analysis'
          })}\n\n`))
          controller.close()
          return
        }

        // Send initial progress
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Initializing culture fit analysis...',
            progress: 10,
            completed: false
          }
        })}\n\n`))

        // Initialize CultureFitAgent
        const cultureAgent = new CultureFitAgent(user.tenantId, user.id)
        
        // Send progress update
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'progress',
          data: {
            stage: 'Analyzing culture fit...',
            progress: 30,
            completed: false
          }
        })}\n\n`))

        // Execute culture fit analysis
        const analysisResult = await cultureAgent.execute(query)
        
        if (!analysisResult.success) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: analysisResult.error || 'Culture fit analysis failed'
          })}\n\n`))
          controller.close()
          return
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

        // Store the result in database if candidateId and jobId are provided
        if (candidateId && analysisResult.metadata?.candidateId) {
          try {
            // Extract score from the analysis text (simple regex approach)
            const scoreMatch = analysisResult.output.match(/(\d+)%/) 
            const overallScore = scoreMatch ? parseInt(scoreMatch[1]) : 75
            
            // Store in culture fit scoring table
            await executeQuery(`
              INSERT INTO ai_culture_fit_scoring (
                candidate_id, job_id, tenant_id, overall_score,
                reasoning, recommendations, created_at
              ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
              ON CONFLICT (candidate_id, job_id) DO UPDATE SET
                overall_score = EXCLUDED.overall_score,
                reasoning = EXCLUDED.reasoning,
                recommendations = EXCLUDED.recommendations,
                created_at = EXCLUDED.created_at
            `, [
              candidateId,
              jobId || null,
              user.tenantId,
              overallScore,
              analysisResult.output,
              JSON.stringify(["Follow-up interview recommended", "Assess cultural alignment in team setting"])
            ])
          } catch (dbError) {
            console.warn('Failed to store culture fit analysis:', dbError)
          }
        }

        // Send final result
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'result',
          data: {
            analysis: analysisResult.output,
            metadata: analysisResult.metadata,
            candidateId: candidateId,
            jobId: jobId,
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
        controller.close()

      } catch (error) {
        console.error('Culture fit analysis streaming error:', error)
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
    console.error('Culture fit analysis API error:', error)
    return NextResponse.json(
      { error: 'Failed to analyze culture fit' },
      { status: 500 }
    )
  }
}

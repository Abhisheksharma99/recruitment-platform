import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'help-bot',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult
  let tokensUsed: number | null = null
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { message, context, documents } = await request.json()

    // Simulate AI processing delay
    await new Promise((resolve) => setTimeout(resolve, 1000))

    // Mock AI response based on context and message
    let response = "I'd be happy to help you with that!"
    let suggestions: string[] = []
    let relatedDocs: any[] = []

    // Context-aware responses
    if (message.toLowerCase().includes("resume") || message.toLowerCase().includes("matching")) {
      response =
        "Our AI resume matching analyzes candidate resumes against job requirements using natural language processing. It considers skills, experience, and qualifications to provide a compatibility score."
      suggestions = ["How to improve match scores?", "What factors are considered?", "Can I adjust matching criteria?"]
      relatedDocs = documents.filter((doc: any) => doc.tags.includes("ai") || doc.tags.includes("matching"))
    } else if (message.toLowerCase().includes("culture") || message.toLowerCase().includes("fit")) {
      response =
        "Culture fit scoring evaluates how well a candidate aligns with your company values. It analyzes their responses, experience, and background against your defined cultural values."
      suggestions = [
        "How to set company values?",
        "Interpreting culture scores",
        "Best practices for culture assessment",
      ]
      relatedDocs = documents.filter((doc: any) => doc.tags.includes("culture") || doc.tags.includes("values"))
    } else if (message.toLowerCase().includes("skill") || message.toLowerCase().includes("gap")) {
      response =
        "Skill gap analysis compares employee skills with role requirements to identify training needs. It helps create personalized development plans and track skill progression."
      suggestions = ["Running skill assessments", "Creating training plans", "Tracking skill development"]
    } else if (message.toLowerCase().includes("onboarding")) {
      response =
        "Our automated onboarding workflows guide new hires through structured processes. You can customize workflows by department and track completion progress."
      suggestions = ["Creating custom workflows", "Tracking onboarding progress", "Best onboarding practices"]
    } else if (message.toLowerCase().includes("wellbeing") || message.toLowerCase().includes("pulse")) {
      response =
        "The wellbeing pulse feature helps monitor employee mental health through weekly check-ins. It identifies burnout risks and provides early intervention alerts."
      suggestions = ["Setting up pulse surveys", "Understanding burnout indicators", "Supporting employee wellbeing"]
    }

    return NextResponse.json({
      content: response,
      suggestions: suggestions.slice(0, 3),
      documents: relatedDocs.slice(0, 3).map((doc: any) => ({
        title: doc.title,
        url: doc.url,
        relevance: 0.8,
      })),
    })
  } catch (error) {
    console.error("Help bot error:", error)
        // Consume tokens for successful operation
    await consumeTokens(tokensUsed || 0, {
      operationType: 'help-bot',
      success: true
    })
    return NextResponse.json({
      error: "Failed to process help request",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// app/api/applications/[applicationId]/messages/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// POST - Send a message in an application conversation
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ applicationId: string }> }
) {
  try {
    console.log('=== Send Message API POST Started ===')

    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { applicationId } = await params
    const body = await request.json()
    const { content } = body

    if (!content || !content.trim()) {
      return NextResponse.json({ error: "Message content is required" }, { status: 400 })
    }

    console.log(`Sending message for application ${applicationId}`)

    // Get the current application to verify access and get pipeline
    const appResult = await executeQuery(`
      SELECT
        a.id,
        a.candidate_id,
        a.pipeline,
        j.posted_by,
        j.recruiter_id
      FROM applications a
      INNER JOIN jobs j ON a.job_id = j.id
      WHERE a.id = $1
      AND a.tenant_id = $2
    `, [applicationId, user.tenantId])

    if (appResult.rows.length === 0) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 })
    }

    const application = appResult.rows[0]

    // Verify user has access to this conversation
    const isCandidate = user.id === application.candidate_id
    const isRecruiter = user.id === application.posted_by || user.id === application.recruiter_id

    if (!isCandidate && !isRecruiter) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 })
    }

    // Parse existing pipeline
    let pipelineData: any = {}
    try {
      if (application.pipeline) {
        pipelineData = typeof application.pipeline === 'string'
          ? JSON.parse(application.pipeline)
          : application.pipeline
      }
    } catch (e) {
      console.error('Error parsing pipeline:', e)
    }

    // Initialize messages array if it doesn't exist
    if (!pipelineData.messages || !Array.isArray(pipelineData.messages)) {
      pipelineData.messages = []
    }

    // Create new message
    const newMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      senderId: user.id,
      senderName: user.name || 'Unknown',
      senderRole: isCandidate ? 'candidate' : 'recruiter',
      content: content.trim(),
      timestamp: new Date().toISOString(),
      read: false,
    }

    // Add message to array
    pipelineData.messages.push(newMessage)

    // Update the application pipeline
    const updateResult = await executeQuery(`
      UPDATE applications
      SET
        pipeline = $1,
        updated_at = NOW()
      WHERE id = $2
      AND tenant_id = $3
      RETURNING id, pipeline, updated_at
    `, [JSON.stringify(pipelineData), applicationId, user.tenantId])

    if (updateResult.rows.length === 0) {
      return NextResponse.json({ error: "Failed to send message" }, { status: 500 })
    }

    console.log(`Successfully sent message in application ${applicationId}`)

    return NextResponse.json({
      success: true,
      message: newMessage,
      applicationId,
    })

  } catch (error) {
    console.error('=== Send Message API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    return NextResponse.json({
      error: 'Failed to send message'
    }, { status: 500 })
  }
}

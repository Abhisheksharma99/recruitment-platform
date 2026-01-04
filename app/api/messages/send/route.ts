// app/api/messages/send/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// POST - Send a message (creates application if needed for general inquiry)
export async function POST(request: NextRequest) {
  try {
    console.log('=== Send General Message API POST Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { recipientId, content, applicationId } = body

    if (!content || !content.trim()) {
      return NextResponse.json({ error: "Message content is required" }, { status: 400 })
    }

    console.log(`Sending message to ${recipientId}`)

    let finalApplicationId = applicationId

    // If there's an existing application ID, use it
    if (applicationId && !applicationId.startsWith('new_')) {
      // Verify the application exists
      const appCheck = await executeQuery(`
        SELECT id, pipeline
        FROM applications
        WHERE id = $1
        AND tenant_id = $2
      `, [applicationId, user.tenantId])

      if (appCheck.rows.length === 0) {
        return NextResponse.json({ error: "Application not found" }, { status: 404 })
      }

      // Use existing application
      finalApplicationId = applicationId
    } else {
      // No application exists - create a general inquiry application
      // First, create or find a "General Inquiry" job for this recruiter
      let generalJobId = null

      const existingGeneralJob = await executeQuery(`
        SELECT id
        FROM jobs
        WHERE posted_by = $1
        AND tenant_id = $2
        AND title = 'General Inquiry'
        LIMIT 1
      `, [recipientId, user.tenantId])

      if (existingGeneralJob.rows.length > 0) {
        generalJobId = existingGeneralJob.rows[0].id
      } else {
        // Create a general inquiry job
        generalJobId = `job_general_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
        await executeQuery(`
          INSERT INTO jobs (
            id, title, company_id, tenant_id, description, requirements,
            required_skills, location, type, salary, posted_by, recruiter_id,
            status, department, applicants, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
        `, [
          generalJobId,
          'General Inquiry',
          null,
          user.tenantId,
          'General messaging and inquiries',
          JSON.stringify([]),
          JSON.stringify([]),
          null,
          'inquiry',
          null,
          recipientId,
          recipientId,
          'active',
          'General',
          JSON.stringify([]),
          new Date().toISOString(),
          new Date().toISOString()
        ])
      }

      // Create application for general inquiry
      finalApplicationId = `app_inquiry_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
      await executeQuery(`
        INSERT INTO applications (
          id, job_id, candidate_id, tenant_id, status, resume_url,
          cover_letter, ai_match_score, culture_fit_score, pipeline,
          applied_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      `, [
        finalApplicationId,
        generalJobId,
        user.id,
        user.tenantId,
        'inquiry',
        null,
        null,
        null,
        null,
        JSON.stringify({ stage: 'inquiry', messages: [], notes: 'General inquiry conversation' }),
        new Date().toISOString(),
        new Date().toISOString()
      ])
    }

    // Now add the message to the application's pipeline
    const appResult = await executeQuery(`
      SELECT id, pipeline
      FROM applications
      WHERE id = $1
      AND tenant_id = $2
    `, [finalApplicationId, user.tenantId])

    if (appResult.rows.length === 0) {
      return NextResponse.json({ error: "Failed to create conversation" }, { status: 500 })
    }

    const application = appResult.rows[0]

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
      senderRole: user.role === 'candidate' ? 'candidate' : 'recruiter',
      content: content.trim(),
      timestamp: new Date().toISOString(),
      read: false,
    }

    // Add message to array
    pipelineData.messages.push(newMessage)

    // Update the application pipeline
    await executeQuery(`
      UPDATE applications
      SET
        pipeline = $1,
        updated_at = NOW()
      WHERE id = $2
      AND tenant_id = $3
    `, [JSON.stringify(pipelineData), finalApplicationId, user.tenantId])

    console.log(`Successfully sent message in application ${finalApplicationId}`)

    return NextResponse.json({
      success: true,
      message: newMessage,
      applicationId: finalApplicationId,
    })

  } catch (error) {
    console.error('=== Send General Message API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    return NextResponse.json({
      error: 'Failed to send message'
    }, { status: 500 })
  }
}

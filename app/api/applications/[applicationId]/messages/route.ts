// app/api/applications/[applicationId]/messages/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// POST - Send a message in an application conversation
// This endpoint now writes to the messages table (not applications.pipeline)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ applicationId: string }> }
) {
  try {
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

    // If this is a conversations table ID (not an application ID), use it directly
    let conversationId = applicationId

    // Check if this is actually a conversation ID
    const convCheck = await executeQuery(`
      SELECT id FROM conversations WHERE id = $1 AND tenant_id = $2
    `, [applicationId, user.tenantId])

    if (convCheck.rows.length > 0) {
      conversationId = applicationId
    } else {
      // It's an application ID - find or create the corresponding conversation
      const appResult = await executeQuery(`
        SELECT
          a.id,
          a.candidate_id,
          j.posted_by as recruiter_id,
          j.recruiter_id as alt_recruiter_id
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        WHERE a.id = $1 AND a.tenant_id = $2
      `, [applicationId, user.tenantId])

      if (appResult.rows.length === 0) {
        return NextResponse.json({ error: "Application not found" }, { status: 404 })
      }

      const application = appResult.rows[0]
      const candidateId = application.candidate_id
      const recruiterId = application.recruiter_id || application.alt_recruiter_id

      // Verify user has access
      const isCandidate = user.id === candidateId
      const isRecruiter = user.id === recruiterId || user.id === application.alt_recruiter_id

      if (!isCandidate && !isRecruiter) {
        return NextResponse.json({ error: "Access denied" }, { status: 403 })
      }

      // Find or create conversation
      const existingConv = await executeQuery(`
        SELECT id FROM conversations
        WHERE candidate_id = $1 AND recruiter_id = $2 AND tenant_id = $3
        LIMIT 1
      `, [candidateId, recruiterId, user.tenantId])

      if (existingConv.rows.length > 0) {
        conversationId = existingConv.rows[0].id
      } else {
        // Create conversation
        conversationId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
        await executeQuery(`
          INSERT INTO conversations (
            id, candidate_id, recruiter_id, tenant_id, status, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, 'active', NOW(), NOW())
        `, [conversationId, candidateId, recruiterId, user.tenantId])
      }
    }

    // Create the message in the messages table
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    await executeQuery(`
      INSERT INTO messages (
        id, conversation_id, sender_id, content, message_type, tenant_id, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, 'text', $5, NOW(), NOW())
    `, [messageId, conversationId, user.id, content.trim(), user.tenantId])

    // Update conversation timestamp
    await executeQuery(`
      UPDATE conversations SET updated_at = NOW() WHERE id = $1
    `, [conversationId])

    const newMessage = {
      id: messageId,
      senderId: user.id,
      senderName: user.name || 'Unknown',
      senderRole: user.role === 'candidate' ? 'candidate' : 'recruiter',
      content: content.trim(),
      timestamp: new Date().toISOString(),
      read: false,
    }

    return NextResponse.json({
      success: true,
      message: newMessage,
      applicationId: conversationId,
      conversationId: conversationId,
    })

  } catch (error) {
    console.error('Send Message API Error:', error)
    return NextResponse.json({
      error: 'Failed to send message'
    }, { status: 500 })
  }
}

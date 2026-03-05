import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ candidateId: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user || !['admin', 'recruiter', 'super_admin'].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { candidateId } = await params

    console.log(`Fetching conversation for candidate ${candidateId} and user ${user.id}`)

    // Check if candidate exists and user has access
    let candidateCheck = `
      SELECT c.id, c.name, c.email FROM candidates c
      WHERE c.id = $1
    `
    const checkParams: any[] = [candidateId]

    if (user.role === "recruiter") {
      candidateCheck += ` AND (
        c.tenant_id = $2 OR
        EXISTS (
          SELECT 1 FROM applications a
          LEFT JOIN jobs j ON a.job_id = j.id
          WHERE a.candidate_id = c.id
          AND (j.posted_by = $3 OR j.recruiter_id = $3)
        )
      )`
      checkParams.push(user.tenantId, user.id)
    } else if (user.role === "admin") {
      candidateCheck += ` AND c.tenant_id = $2`
      checkParams.push(user.tenantId)
    }

    const candidateResult = await executeQuery(candidateCheck, checkParams)

    if (candidateResult.rows.length === 0) {
      return NextResponse.json({ error: "Candidate not found or access denied" }, { status: 404 })
    }

    const candidate = candidateResult.rows[0]

    // Look for existing conversation
    const conversationResult = await executeQuery(`
      SELECT
        c.id,
        c.candidate_id as "candidateId",
        c.recruiter_id as "recruiterId",
        c.subject,
        c.status,
        c.created_at as "createdAt",
        c.updated_at as "updatedAt"
      FROM conversations c
      WHERE c.candidate_id = $1 AND c.recruiter_id = $2
      ORDER BY c.updated_at DESC
      LIMIT 1
    `, [candidateId, user.id])

    if (conversationResult.rows.length === 0) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 })
    }

    const conversation = conversationResult.rows[0]

    // Get messages for this conversation
    const messagesResult = await executeQuery(`
      SELECT
        m.id,
        m.conversation_id as "conversationId",
        m.sender_id as "senderId",
        m.content,
        m.created_at as "timestamp",
        m.read_at IS NOT NULL as "read",
        m.message_type as "messageType",
        u.name as "senderName",
        u.role as "senderRole"
      FROM messages m
      LEFT JOIN users u ON m.sender_id = u.id
      WHERE m.conversation_id = $1
      ORDER BY m.created_at ASC
    `, [conversation.id])

    // Count unread messages (messages not sent by current user that haven't been read)
    const unreadResult = await executeQuery(`
      SELECT COUNT(*) as count
      FROM messages
      WHERE conversation_id = $1 AND sender_id != $2 AND read_at IS NULL
    `, [conversation.id, user.id])

    const response = {
      id: conversation.id,
      participantId: candidateId,
      participantName: candidate.name,
      participantEmail: candidate.email,
      participantRole: 'candidate',
      participantTitle: 'Candidate',
      messages: messagesResult.rows,
      unreadCount: parseInt(unreadResult.rows[0].count) || 0,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt
    }

    console.log(`Successfully fetched conversation: ${conversation.id}`)

    return NextResponse.json(response)

  } catch (error) {
    console.error('Failed to fetch conversation:', error)
    return NextResponse.json({
      error: "Failed to fetch conversation",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

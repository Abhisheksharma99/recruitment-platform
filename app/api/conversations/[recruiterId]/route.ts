// app/api/conversations/[recruiterId]/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// GET or CREATE a conversation with a specific recruiter
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ recruiterId: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { recruiterId } = await params

    // Check for existing conversation in conversations table
    const existingConversation = await executeQuery(`
      SELECT
        c.id,
        c.candidate_id,
        c.recruiter_id,
        c.status,
        c.created_at,
        c.updated_at
      FROM conversations c
      WHERE c.candidate_id = $1 AND c.recruiter_id = $2 AND c.tenant_id = $3
      ORDER BY c.updated_at DESC
      LIMIT 1
    `, [user.id, recruiterId, user.tenantId])

    if (existingConversation.rows.length > 0) {
      const conv = existingConversation.rows[0]

      // Get messages for this conversation
      const messagesResult = await executeQuery(`
        SELECT
          m.id,
          m.sender_id as "senderId",
          m.content,
          m.created_at as "timestamp",
          m.read_at IS NOT NULL as "read",
          u.name as "senderName",
          CASE WHEN m.sender_id = $2 THEN 'candidate' ELSE 'recruiter' END as "senderRole"
        FROM messages m
        LEFT JOIN users u ON m.sender_id = u.id
        WHERE m.conversation_id = $1
        ORDER BY m.created_at ASC
      `, [conv.id, user.id])

      // Get recruiter info
      const recruiterInfo = await executeQuery(`
        SELECT u.name, u.email, c.name as company_name
        FROM users u
        LEFT JOIN companies c ON u.company_id = c.id
        WHERE u.id = $1
      `, [recruiterId])

      const recruiter = recruiterInfo.rows[0] || {}
      const messages = messagesResult.rows

      return NextResponse.json({
        id: conv.id,
        participantId: recruiterId,
        participantName: recruiter.name || 'Unknown Recruiter',
        participantRole: 'Recruiter',
        participantCompany: recruiter.company_name || 'Unknown Company',
        jobTitle: 'General Inquiry',
        messages: messages,
        lastMessage: messages.length > 0 ? messages[messages.length - 1].content : '',
        lastMessageTime: messages.length > 0 ? messages[messages.length - 1].timestamp : new Date().toISOString(),
        unreadCount: 0,
        starred: false,
        archived: false,
      })
    }

    // No existing conversation - get recruiter info for new conversation placeholder
    const recruiterInfo = await executeQuery(`
      SELECT
        u.id,
        u.name,
        u.email,
        c.name as company_name
      FROM users u
      LEFT JOIN companies c ON u.company_id = c.id
      WHERE u.id = $1
      AND u.tenant_id = $2
    `, [recruiterId, user.tenantId])

    if (recruiterInfo.rows.length === 0) {
      return NextResponse.json({ error: "Recruiter not found" }, { status: 404 })
    }

    const recruiter = recruiterInfo.rows[0]

    // Return a placeholder conversation - actual conversation will be created on first message
    return NextResponse.json({
      id: `new_${recruiterId}`,
      participantId: recruiterId,
      participantName: recruiter.name || 'Unknown Recruiter',
      participantRole: 'Recruiter',
      participantCompany: recruiter.company_name || 'Unknown Company',
      jobTitle: 'General Inquiry',
      messages: [],
      lastMessage: 'Start a conversation',
      lastMessageTime: new Date().toISOString(),
      unreadCount: 0,
      starred: false,
      archived: false,
    })

  } catch (error) {
    console.error('Get/Create Conversation Error:', error)
    return NextResponse.json({
      error: 'Failed to get conversation'
    }, { status: 500 })
  }
}

// app/api/messages/send/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// POST - Send a message (creates conversation if needed)
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { recipientId, content, applicationId } = body

    if (!content || !content.trim()) {
      return NextResponse.json({ error: "Message content is required" }, { status: 400 })
    }

    if (!recipientId) {
      return NextResponse.json({ error: "Recipient ID is required" }, { status: 400 })
    }

    // Determine candidate and recruiter IDs
    const isCandidate = user.role === 'candidate'
    const candidateId = isCandidate ? user.id : recipientId
    const recruiterId = isCandidate ? recipientId : user.id

    let conversationId: string

    // Check if a conversation already exists between these users
    const existingConv = await executeQuery(`
      SELECT id FROM conversations
      WHERE candidate_id = $1 AND recruiter_id = $2 AND tenant_id = $3
      ORDER BY updated_at DESC
      LIMIT 1
    `, [candidateId, recruiterId, user.tenantId])

    if (existingConv.rows.length > 0) {
      conversationId = existingConv.rows[0].id
    } else {
      // Create new conversation
      conversationId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

      await executeQuery(`
        INSERT INTO conversations (
          id, candidate_id, recruiter_id, tenant_id, status, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, 'active', NOW(), NOW())
      `, [conversationId, candidateId, recruiterId, user.tenantId])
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
      senderRole: isCandidate ? 'candidate' : 'recruiter',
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
    console.error('Send Message Error:', error)
    return NextResponse.json({
      error: 'Failed to send message'
    }, { status: 500 })
  }
}

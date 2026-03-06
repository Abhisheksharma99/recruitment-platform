import { type NextRequest, NextResponse } from "next/server"
import { executeQuery, getClient } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// POST - Create a new conversation
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !['admin', 'recruiter', 'super_admin'].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { participantId, participantType } = await request.json()

    if (!participantId || !participantType) {
      return NextResponse.json({
        error: "participantId and participantType are required"
      }, { status: 400 })
    }

    console.log(`Creating conversation between ${user.id} and ${participantId} (${participantType})`)

    // Check if conversation already exists
    const existingConversation = await executeQuery(`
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
    `, [participantId, user.id])

    if (existingConversation.rows.length > 0) {
      const conversation = existingConversation.rows[0]

      let participantDetails
      if (participantType === 'candidate') {
        const candidate = await executeQuery('SELECT id, name, email FROM candidates WHERE id = $1', [participantId])
        participantDetails = candidate.rows[0]
      } else {
        const userResult = await executeQuery('SELECT id, name, email, role FROM users WHERE id = $1', [participantId])
        participantDetails = userResult.rows[0]
      }

      return NextResponse.json({
        id: conversation.id,
        participantId: participantId,
        participantName: participantDetails?.name || 'Unknown',
        participantEmail: participantDetails?.email || '',
        participantRole: participantType === 'candidate' ? 'candidate' : participantDetails?.role || 'user',
        participantTitle: participantType === 'candidate' ? 'Candidate' : participantDetails?.role || 'User',
        messages: [],
        unreadCount: 0,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt
      })
    }

    // Use transaction to create new conversation
    const client = await getClient()

    try {
      await client.query('BEGIN')

      const conversationId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
      const currentTimestamp = new Date().toISOString()

      // Create conversation
      await client.query(`
        INSERT INTO conversations (
          id, candidate_id, recruiter_id, tenant_id, status, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [conversationId, participantId, user.id, user.tenantId, 'active', currentTimestamp, currentTimestamp])

      // Get participant details
      let participantDetails
      if (participantType === 'candidate') {
        const candidateResult = await client.query('SELECT id, name, email FROM candidates WHERE id = $1', [participantId])
        participantDetails = candidateResult.rows[0]
      } else {
        const userResult = await client.query('SELECT id, name, email, role FROM users WHERE id = $1', [participantId])
        participantDetails = userResult.rows[0]
      }

      await client.query('COMMIT')

      const newConversation = {
        id: conversationId,
        participantId: participantId,
        participantName: participantDetails?.name || 'Unknown',
        participantEmail: participantDetails?.email || '',
        participantRole: participantType === 'candidate' ? 'candidate' : participantDetails?.role || 'user',
        participantTitle: participantType === 'candidate' ? 'Candidate' : participantDetails?.role || 'User',
        messages: [],
        unreadCount: 0,
        createdAt: currentTimestamp,
        updatedAt: currentTimestamp
      }

      console.log(`Successfully created conversation: ${conversationId}`)

      return NextResponse.json(newConversation, { status: 201 })

    } catch (transactionError) {
      await client.query('ROLLBACK')
      throw transactionError
    } finally {
      client.release()
    }

  } catch (error) {
    console.error('Failed to create conversation:', error)
    return NextResponse.json({
      error: "Failed to create conversation",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// GET - Fetch all conversations for the current user
export async function GET(request: NextRequest) {
  try {
    console.log('=== Conversations API GET Started ===')

    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching conversations for user: ${user.email} (${user.role})`)

    let conversations: any[] = []

    // Unified conversation fetching using conversations + messages tables
    const conversationsResult = await executeQuery(`
      SELECT
        c.id,
        c.candidate_id,
        c.recruiter_id,
        c.job_id,
        c.status,
        c.created_at,
        c.updated_at,

        -- Candidate info
        cand.name as candidate_name,
        cand.email as candidate_email,

        -- Recruiter info
        rec.name as recruiter_name,
        rec.email as recruiter_email,

        -- Job info
        j.title as job_title,

        -- Latest message
        latest_msg.content as last_message,
        latest_msg.created_at as last_message_time,

        -- Unread count (messages not from current user that are unread)
        (SELECT COUNT(*) FROM messages msg
         WHERE msg.conversation_id = c.id
         AND msg.sender_id != $1
         AND msg.read_at IS NULL
         AND msg.tenant_id = $2) as unread_count

      FROM conversations c
      LEFT JOIN users cand ON c.candidate_id = cand.id
      LEFT JOIN users rec ON c.recruiter_id = rec.id
      LEFT JOIN jobs j ON c.job_id = j.id
      LEFT JOIN LATERAL (
        SELECT content, created_at
        FROM messages m
        WHERE m.conversation_id = c.id
        ORDER BY m.created_at DESC
        LIMIT 1
      ) latest_msg ON true
      WHERE (c.candidate_id = $1 OR c.recruiter_id = $1)
      AND c.tenant_id = $2
      ORDER BY COALESCE(latest_msg.created_at, c.updated_at) DESC NULLS LAST
    `, [user.id, user.tenantId])

    for (const row of conversationsResult.rows) {
      const isCandidate = user.id === row.candidate_id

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
      `, [row.id, row.candidate_id])

      conversations.push({
        id: row.id,
        participantId: isCandidate ? row.recruiter_id : row.candidate_id,
        participantName: isCandidate
          ? (row.recruiter_name || 'Unknown Recruiter')
          : (row.candidate_name || 'Unknown Candidate'),
        participantRole: isCandidate ? 'Recruiter' : 'Candidate',
        participantCompany: isCandidate ? 'Company' : 'Candidate',
        lastMessage: row.last_message || 'No messages yet',
        lastMessageTime: row.last_message_time || row.updated_at || new Date().toISOString(),
        unreadCount: parseInt(row.unread_count) || 0,
        jobTitle: row.job_title || 'General Inquiry',
        messages: messagesResult.rows,
        starred: false,
        archived: false,
      })
    }

    console.log(`Found ${conversations.length} conversations`)

    return NextResponse.json({ conversations })

  } catch (error) {
    console.error('=== Conversations API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    return NextResponse.json({
      error: 'Failed to fetch conversations',
      conversations: []
    }, { status: 500 })
  }
}

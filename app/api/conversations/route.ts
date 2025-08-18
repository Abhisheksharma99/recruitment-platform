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
        c.participant1_id as "participant1Id",
        c.participant2_id as "participant2Id",
        c.created_at as "createdAt",
        c.updated_at as "updatedAt"
      FROM conversations c
      WHERE (c.participant1_id = $1 AND c.participant2_id = $2)
         OR (c.participant1_id = $2 AND c.participant2_id = $1)
    `, [user.id, participantId])

    if (existingConversation.rows.length > 0) {
      // Return existing conversation with participant details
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
          id, participant1_id, participant2_id, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5)
      `, [conversationId, user.id, participantId, currentTimestamp, currentTimestamp])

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

// GET endpoint removed - moved to separate candidate conversation route


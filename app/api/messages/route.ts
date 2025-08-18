import { type NextRequest, NextResponse } from "next/server"
import { executeQuery, getClient } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// In-memory store for SSE connections
const sseConnections = new Map<string, { response: Response; userId: string }>()

// POST - Send a new message
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { conversationId, content, recipientId } = await request.json()

    if (!conversationId || !content || !recipientId) {
      return NextResponse.json({ 
        error: "conversationId, content, and recipientId are required" 
      }, { status: 400 })
    }

    console.log(`Sending message from ${user.id} to ${recipientId} in conversation ${conversationId}`)

    // Use transaction to send message
    const client = await getClient()
    
    try {
      await client.query('BEGIN')

      const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
      const currentTimestamp = new Date().toISOString()

      // Insert message
      const messageResult = await client.query(`
        INSERT INTO messages (
          id, conversation_id, sender_id, recipient_id, content, 
          sent_at, read, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
      `, [
        messageId, conversationId, user.id, recipientId, content,
        currentTimestamp, false, currentTimestamp, currentTimestamp
      ])

      // Update conversation timestamp
      await client.query(`
        UPDATE conversations 
        SET updated_at = $1 
        WHERE id = $2
      `, [currentTimestamp, conversationId])

      await client.query('COMMIT')

      const newMessage = {
        id: messageResult.rows[0].id,
        conversationId: conversationId,
        senderId: user.id,
        senderName: user.name,
        senderRole: user.role,
        recipientId: recipientId,
        content: content,
        timestamp: currentTimestamp,
        read: false
      }

      // Broadcast message to recipient via SSE if they're connected
      broadcastToUser(recipientId, {
        type: 'new_message',
        data: newMessage
      })

      console.log(`Successfully sent message: ${messageId}`)

      return NextResponse.json(newMessage, { status: 201 })
      
    } catch (transactionError) {
      await client.query('ROLLBACK')
      throw transactionError
    } finally {
      client.release()
    }

  } catch (error) {
    console.error('Failed to send message:', error)
    return NextResponse.json({ 
      error: "Failed to send message",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// GET - Fetch messages for a conversation with SSE support
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const conversationId = searchParams.get('conversationId')
  const stream = searchParams.get('stream') === 'true'

  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // If streaming is requested, set up SSE
    if (stream) {
      return setupSSE(user.id)
    }

    // Regular fetch of messages
    if (!conversationId) {
      return NextResponse.json({ error: "conversationId is required" }, { status: 400 })
    }

    console.log(`Fetching messages for conversation ${conversationId}`)

    // Verify user has access to this conversation
    const conversationCheck = await executeQuery(`
      SELECT id FROM conversations 
      WHERE id = $1 AND (participant1_id = $2 OR participant2_id = $2)
    `, [conversationId, user.id])

    if (conversationCheck.rows.length === 0) {
      return NextResponse.json({ error: "Conversation not found or access denied" }, { status: 404 })
    }

    // Fetch messages
    const messagesResult = await executeQuery(`
      SELECT 
        m.id,
        m.conversation_id as "conversationId",
        m.sender_id as "senderId",
        m.recipient_id as "recipientId",
        m.content,
        m.sent_at as "timestamp",
        m.read,
        u.name as "senderName",
        u.role as "senderRole"
      FROM messages m
      LEFT JOIN users u ON m.sender_id = u.id
      WHERE m.conversation_id = $1
      ORDER BY m.sent_at ASC
    `, [conversationId])

    // Mark messages as read if they were sent to current user
    await executeQuery(`
      UPDATE messages 
      SET read = true, updated_at = CURRENT_TIMESTAMP
      WHERE conversation_id = $1 AND recipient_id = $2 AND read = false
    `, [conversationId, user.id])

    return NextResponse.json({
      messages: messagesResult.rows,
      total: messagesResult.rows.length
    })

  } catch (error) {
    console.error('Failed to fetch messages:', error)
    return NextResponse.json({ 
      error: "Failed to fetch messages",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// Setup Server-Sent Events
function setupSSE(userId: string): Response {
  const encoder = new TextEncoder()
  
  const stream = new ReadableStream({
    start(controller) {
      // Store connection
      const connectionId = `${userId}_${Date.now()}`
      
      // Send initial connection confirmation
      const initialData = `data: ${JSON.stringify({ type: 'connected', userId })}\n\n`
      controller.enqueue(encoder.encode(initialData))

      // Store connection for later use
      sseConnections.set(connectionId, { 
        response: new Response(stream),
        userId: userId
      })

      // Keep connection alive with periodic ping
      const keepAlive = setInterval(() => {
        try {
          const pingData = `data: ${JSON.stringify({ type: 'ping', timestamp: new Date().toISOString() })}\n\n`
          controller.enqueue(encoder.encode(pingData))
        } catch (error) {
          console.log('SSE connection closed for user:', userId)
          clearInterval(keepAlive)
          sseConnections.delete(connectionId)
          controller.close()
        }
      }, 30000) // Ping every 30 seconds

      // Clean up on close
      return () => {
        clearInterval(keepAlive)
        sseConnections.delete(connectionId)
      }
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control'
    }
  })
}

// Broadcast message to specific user
function broadcastToUser(userId: string, message: any) {
  const encoder = new TextEncoder()
  
  for (const [connectionId, connection] of sseConnections.entries()) {
    if (connection.userId === userId) {
      try {
        const data = `data: ${JSON.stringify(message)}\n\n`
        // Note: In a real implementation, you'd need to access the controller
        // This is a simplified version for demonstration
        console.log(`Broadcasting to user ${userId}:`, message)
      } catch (error) {
        console.error('Failed to broadcast to user:', userId, error)
        sseConnections.delete(connectionId)
      }
    }
  }
}
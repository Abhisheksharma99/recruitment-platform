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

    if (user.role === 'candidate') {
      // Fetch conversations between candidate and recruiters
      // Get all applications to find recruiters the candidate has interacted with
      const result = await executeQuery(`
        SELECT DISTINCT ON (u.id)
          u.id as recruiter_id,
          u.name as recruiter_name,
          u.email as recruiter_email,
          c.name as company_name,
          j.title as job_title,
          a.id as application_id,
          a.pipeline,
          a.updated_at
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        LEFT JOIN users u ON j.posted_by = u.id
        LEFT JOIN companies c ON j.company_id = c.id
        WHERE a.candidate_id = $1
        AND a.tenant_id = $2
        ORDER BY u.id, a.updated_at DESC
      `, [user.id, user.tenantId])

      // Group by recruiter and get the most recent job/application
      const recruiterMap = new Map()

      for (const row of result.rows) {
        if (!recruiterMap.has(row.recruiter_id)) {
          let messages: any[] = []
          let lastMessage = ''
          let lastMessageTime = new Date().toISOString()
          let unreadCount = 0

          // Extract messages from pipeline if exists
          try {
            if (row.pipeline) {
              const pipelineData = typeof row.pipeline === 'string' ? JSON.parse(row.pipeline) : row.pipeline
              if (pipelineData.messages && Array.isArray(pipelineData.messages)) {
                messages = pipelineData.messages
                if (messages.length > 0) {
                  const lastMsg = messages[messages.length - 1]
                  lastMessage = lastMsg.content || ''
                  lastMessageTime = lastMsg.timestamp || new Date().toISOString()

                  // Count unread messages (messages from recruiter that are not read)
                  unreadCount = messages.filter((msg: any) =>
                    msg.senderRole === 'recruiter' && !msg.read
                  ).length
                }
              }
            }
          } catch (e) {
            console.error('Error parsing pipeline messages:', e)
          }

          recruiterMap.set(row.recruiter_id, {
            id: row.application_id,
            participantId: row.recruiter_id,
            participantName: row.recruiter_name || 'Unknown Recruiter',
            participantRole: 'Recruiter',
            participantCompany: row.company_name || 'Unknown Company',
            lastMessage: lastMessage || 'No messages yet',
            lastMessageTime: lastMessageTime,
            unreadCount: unreadCount,
            jobTitle: row.job_title || 'Job Position',
            messages: messages,
            starred: false,
            archived: false,
          })
        }
      }

      conversations = Array.from(recruiterMap.values())
    } else if (user.role === 'recruiter') {
      // Fetch conversations between recruiter and candidates
      const result = await executeQuery(`
        SELECT DISTINCT ON (u.id)
          u.id as candidate_id,
          u.name as candidate_name,
          u.email as candidate_email,
          j.title as job_title,
          a.id as application_id,
          a.pipeline,
          a.updated_at
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        LEFT JOIN users u ON a.candidate_id = u.id
        WHERE (j.posted_by = $1 OR j.recruiter_id = $1)
        AND a.tenant_id = $2
        ORDER BY u.id, a.updated_at DESC
      `, [user.id, user.tenantId])

      // Group by candidate
      const candidateMap = new Map()

      for (const row of result.rows) {
        if (!candidateMap.has(row.candidate_id)) {
          let messages: any[] = []
          let lastMessage = ''
          let lastMessageTime = new Date().toISOString()
          let unreadCount = 0

          // Extract messages from pipeline if exists
          try {
            if (row.pipeline) {
              const pipelineData = typeof row.pipeline === 'string' ? JSON.parse(row.pipeline) : row.pipeline
              if (pipelineData.messages && Array.isArray(pipelineData.messages)) {
                messages = pipelineData.messages
                if (messages.length > 0) {
                  const lastMsg = messages[messages.length - 1]
                  lastMessage = lastMsg.content || ''
                  lastMessageTime = lastMsg.timestamp || new Date().toISOString()

                  // Count unread messages (messages from candidate that are not read)
                  unreadCount = messages.filter((msg: any) =>
                    msg.senderRole === 'candidate' && !msg.read
                  ).length
                }
              }
            }
          } catch (e) {
            console.error('Error parsing pipeline messages:', e)
          }

          candidateMap.set(row.candidate_id, {
            id: row.application_id,
            participantId: row.candidate_id,
            participantName: row.candidate_name || 'Unknown Candidate',
            participantRole: 'Candidate',
            participantCompany: 'Candidate',
            lastMessage: lastMessage || 'No messages yet',
            lastMessageTime: lastMessageTime,
            unreadCount: unreadCount,
            jobTitle: row.job_title || 'Job Position',
            messages: messages,
            starred: false,
            archived: false,
          })
        }
      }

      conversations = Array.from(candidateMap.values())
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


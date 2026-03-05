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
    console.log('=== Get/Create Conversation API Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { recruiterId } = await params

    console.log(`Finding or creating conversation between ${user.id} and ${recruiterId}`)

    // Check if there's an existing application between this candidate and recruiter
    const existingConversation = await executeQuery(`
      SELECT
        a.id as application_id,
        a.pipeline,
        j.title as job_title,
        u.name as recruiter_name,
        c.name as company_name
      FROM applications a
      INNER JOIN jobs j ON a.job_id = j.id
      LEFT JOIN users u ON j.posted_by = u.id
      LEFT JOIN companies c ON j.company_id = c.id
      WHERE a.candidate_id = $1
      AND (j.posted_by = $2 OR j.recruiter_id = $2)
      AND a.tenant_id = $3
      ORDER BY a.updated_at DESC
      LIMIT 1
    `, [user.id, recruiterId, user.tenantId])

    if (existingConversation.rows.length > 0) {
      // Return existing conversation
      const conv = existingConversation.rows[0]
      let messages: any[] = []

      try {
        if (conv.pipeline) {
          const pipelineData = typeof conv.pipeline === 'string' ? JSON.parse(conv.pipeline) : conv.pipeline
          messages = pipelineData.messages || []
        }
      } catch (e) {
        console.error('Error parsing pipeline:', e)
      }

      return NextResponse.json({
        id: conv.application_id,
        participantId: recruiterId,
        participantName: conv.recruiter_name || 'Unknown Recruiter',
        participantRole: 'Recruiter',
        participantCompany: conv.company_name || 'Unknown Company',
        jobTitle: conv.job_title || 'General Inquiry',
        messages: messages,
        lastMessage: messages.length > 0 ? messages[messages.length - 1].content : '',
        lastMessageTime: messages.length > 0 ? messages[messages.length - 1].timestamp : new Date().toISOString(),
        unreadCount: 0,
        starred: false,
        archived: false,
      })
    }

    // No existing application, get recruiter info for new conversation placeholder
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

    // Return a placeholder conversation (no application yet - messages will create one)
    return NextResponse.json({
      id: `new_${recruiterId}`, // Placeholder ID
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
    console.error('=== Get/Create Conversation API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    return NextResponse.json({
      error: 'Failed to get conversation'
    }, { status: 500 })
  }
}

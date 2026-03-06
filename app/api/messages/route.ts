import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { executeQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get('conversationId');
    const stream = searchParams.get('stream') === 'true';

    // Handle SSE streaming for real-time messages
    if (stream) {
      const sseHeaders = new Headers({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
      });

      const userId = user.id;
      const tenantId = user.tenantId;
      let lastChecked = new Date().toISOString();

      const encoder = new TextEncoder();
      const sseStream = new ReadableStream({
        start(controller) {
          // Send initial connection message
          const data = `data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`;
          controller.enqueue(encoder.encode(data));

          // Poll for new messages every 5 seconds
          const interval = setInterval(async () => {
            try {
              // Check for new messages since last check
              const newMessages = await executeQuery(`
                SELECT
                  m.id,
                  m.conversation_id as "conversationId",
                  m.sender_id as "senderId",
                  m.content,
                  m.created_at as "timestamp",
                  m.read_at IS NOT NULL as "read",
                  u.name as "senderName",
                  u.role as "senderRole"
                FROM messages m
                LEFT JOIN users u ON m.sender_id = u.id
                JOIN conversations c ON m.conversation_id = c.id
                WHERE (c.candidate_id = $1 OR c.recruiter_id = $1)
                AND c.tenant_id = $2
                AND m.sender_id != $1
                AND m.created_at > $3
                ORDER BY m.created_at ASC
                LIMIT 10
              `, [userId, tenantId, lastChecked]);

              if (newMessages.rows.length > 0) {
                lastChecked = newMessages.rows[newMessages.rows.length - 1].timestamp;

                for (const msg of newMessages.rows) {
                  const msgData = `data: ${JSON.stringify({
                    type: 'new_message',
                    data: msg
                  })}\n\n`;
                  controller.enqueue(encoder.encode(msgData));
                }
              } else {
                // Send heartbeat
                const heartbeat = `data: ${JSON.stringify({
                  type: 'heartbeat',
                  timestamp: new Date().toISOString()
                })}\n\n`;
                controller.enqueue(encoder.encode(heartbeat));
              }
            } catch (error) {
              console.error('SSE poll error:', error);
            }
          }, 5000);

          // Cleanup on close
          const cleanup = () => {
            clearInterval(interval);
            try { controller.close(); } catch {}
          };

          request.signal?.addEventListener('abort', cleanup);
        }
      });

      return new Response(sseStream, { headers: sseHeaders });
    }

    if (conversationId) {
      // Get specific conversation
      const result = await executeQuery(
        `SELECT
          m.id,
          m.conversation_id as "conversationId",
          m.sender_id as "senderId",
          m.content,
          m.message_type as "messageType",
          m.created_at as "timestamp",
          m.read_at as "readAt",

          -- Sender info
          u.name as "senderName",
          u.email as "senderEmail",
          COALESCE(ep.role, u.role) as "senderRole"

        FROM messages m
        LEFT JOIN users u ON m.sender_id = u.id
        LEFT JOIN employee_profiles ep ON u.id = ep.user_id
        WHERE m.conversation_id = $1 AND m.tenant_id = $2
        ORDER BY m.created_at ASC`,
        [conversationId, user.tenantId]
      );

      const messages = result.rows.map(row => ({
        id: row.id,
        conversationId: row.conversationId,
        senderId: row.senderId,
        senderName: row.senderName,
        senderEmail: row.senderEmail,
        senderRole: row.senderRole,
        content: row.content,
        messageType: row.messageType,
        timestamp: row.timestamp,
        read: !!row.readAt
      }));

      return NextResponse.json({
        success: true,
        messages
      });
    }

    // Get all conversations for the user
    const conversationsResult = await executeQuery(
      `SELECT DISTINCT
        c.id,
        c.candidate_id as "candidateId",
        c.recruiter_id as "recruiterId",
        c.job_id as "jobId",
        c.status,
        c.created_at as "createdAt",

        -- Candidate info
        cand_user.name as "candidateName",
        cand_user.email as "candidateEmail",

        -- Recruiter info
        rec_user.name as "recruiterName",
        rec_user.email as "recruiterEmail",

        -- Job info
        j.title as "jobTitle",

        -- Latest message
        latest_msg.content as "latestMessage",
        latest_msg.created_at as "latestMessageTime",

        -- Unread count
        (SELECT COUNT(*) FROM messages msg
         WHERE msg.conversation_id = c.id
         AND msg.sender_id != $1
         AND msg.read_at IS NULL) as "unreadCount"

      FROM conversations c
      LEFT JOIN users cand_user ON c.candidate_id = cand_user.id
      LEFT JOIN users rec_user ON c.recruiter_id = rec_user.id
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
      ORDER BY latest_msg.created_at DESC NULLS LAST`,
      [user.id, user.tenantId]
    );

    const conversations = conversationsResult.rows.map(row => ({
      id: row.id,
      candidateId: row.candidateId,
      recruiterId: row.recruiterId,
      jobId: row.jobId,
      status: row.status,
      createdAt: row.createdAt,
      participantName: user.id === row.candidateId ? row.recruiterName : row.candidateName,
      participantEmail: user.id === row.candidateId ? row.recruiterEmail : row.candidateEmail,
      participantRole: user.id === row.candidateId ? 'recruiter' : 'candidate',
      jobTitle: row.jobTitle,
      latestMessage: row.latestMessage,
      latestMessageTime: row.latestMessageTime,
      unreadCount: parseInt(row.unreadCount) || 0
    }));

    return NextResponse.json({
      success: true,
      conversations
    });

  } catch (error) {
    console.error("Error fetching messages:", error);
    return NextResponse.json(
      { error: "Failed to fetch messages" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { conversationId, content, messageType, recipientId } = await request.json();

    if (!content?.trim()) {
      return NextResponse.json(
        { error: "Message content is required" },
        { status: 400 }
      );
    }

    let finalConversationId = conversationId;

    // If no conversation ID, create a new conversation
    if (!conversationId && recipientId) {
      const newConversationId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

      // Create conversation record
      await executeQuery(
        `INSERT INTO conversations (
          id, candidate_id, recruiter_id, tenant_id, status, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, 'active', NOW(), NOW())`,
        [
          newConversationId,
          user.role === 'candidate' ? user.id : recipientId,
          user.role === 'recruiter' ? user.id : recipientId,
          user.tenantId
        ]
      );

      finalConversationId = newConversationId;
    }

    if (!finalConversationId) {
      return NextResponse.json(
        { error: "Conversation ID or recipient ID is required" },
        { status: 400 }
      );
    }

    // Create the message
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

    const result = await executeQuery(
      `INSERT INTO messages (
        id, conversation_id, sender_id, content, message_type, tenant_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
      RETURNING *`,
      [
        messageId,
        finalConversationId,
        user.id,
        content.trim(),
        messageType || 'text',
        user.tenantId
      ]
    );

    // Update conversation timestamp
    await executeQuery(
      `UPDATE conversations
       SET updated_at = NOW()
       WHERE id = $1 AND tenant_id = $2`,
      [finalConversationId, user.tenantId]
    );

    return NextResponse.json({
      success: true,
      message: result.rows[0],
      conversationId: finalConversationId
    });

  } catch (error) {
    console.error("Error sending message:", error);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { messageIds, action } = await request.json();

    if (action === 'mark_read' && messageIds?.length) {
      // Mark messages as read
      await executeQuery(
        `UPDATE messages
         SET read_at = NOW(), updated_at = NOW()
         WHERE id = ANY($1) AND tenant_id = $2 AND sender_id != $3`,
        [messageIds, user.tenantId, user.id]
      );

      return NextResponse.json({
        success: true,
        message: "Messages marked as read"
      });
    }

    return NextResponse.json(
      { error: "Invalid action" },
      { status: 400 }
    );

  } catch (error) {
    console.error("Error updating messages:", error);
    return NextResponse.json(
      { error: "Failed to update messages" },
      { status: 500 }
    );
  }
}
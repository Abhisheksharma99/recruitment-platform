/**
 * AI Conversation Session API
 * Endpoints for managing individual conversation sessions
 */

import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { ConversationMemoryService } from "@/lib/conversation-memory-service";

/**
 * GET /api/ai/sessions/{sessionId}
 * Get a specific conversation session with full message history
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { sessionId } = await params;
    const session = await ConversationMemoryService.getSession(
      sessionId,
      true  // Include messages
    );

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // Verify user owns this session
    if (session.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({ success: true, session });

  } catch (error) {
    console.error("Error getting session:", error);
    return NextResponse.json({
      error: "Failed to get session"
    }, { status: 500 });
  }
}

/**
 * DELETE /api/ai/sessions/{sessionId}
 * Clear all messages from a conversation session
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { sessionId } = await params;
    const session = await ConversationMemoryService.getSession(
      sessionId,
      false
    );

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // Verify user owns this session
    if (session.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await ConversationMemoryService.clearMessages(sessionId);

    return NextResponse.json({
      success: true,
      message: "Session cleared successfully"
    });

  } catch (error) {
    console.error("Error clearing session:", error);
    return NextResponse.json({
      error: "Failed to clear session"
    }, { status: 500 });
  }
}

/**
 * AI Conversation Sessions API
 * Endpoints for managing conversation sessions
 */

import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { ConversationMemoryService } from "@/lib/conversation-memory-service";

/**
 * GET /api/ai/sessions?status=active&limit=50
 * List all conversation sessions for the current user
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'active';
    const limit = parseInt(searchParams.get('limit') || '50');

    const sessions = await ConversationMemoryService.listSessions(
      user.tenantId,
      user.id,
      status,
      limit
    );

    return NextResponse.json({ success: true, sessions });

  } catch (error) {
    console.error("Error listing sessions:", error);
    return NextResponse.json({
      error: "Failed to list sessions"
    }, { status: 500 });
  }
}

/**
 * POST /api/ai/sessions
 * Create a new conversation session
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { sessionType } = body;

    const session = await ConversationMemoryService.createSession(
      user.tenantId,
      user.id,
      sessionType || 'chat'
    );

    return NextResponse.json({ success: true, session }, { status: 201 });

  } catch (error) {
    console.error("Error creating session:", error);
    return NextResponse.json({
      error: "Failed to create session"
    }, { status: 500 });
  }
}

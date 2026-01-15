/**
 * Conversation Memory Service
 *
 * Centralized service for AI conversation session and message management.
 * Handles persistent storage, context window management, and token-aware message retrieval.
 */

import { executeQuery } from "@/lib/db";
import type {
  ConversationSession,
  ConversationMessage,
  ContextWindow,
  GetMessagesOptions
} from "@/lib/types/conversation";

export class ConversationMemoryService {

  /**
   * Create a new conversation session
   */
  static async createSession(
    tenantId: string,
    userId: string,
    sessionType: string = 'chat'
  ): Promise<ConversationSession> {
    const sessionId = `ai_sess_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    await executeQuery(`
      INSERT INTO ai_conversation_sessions (
        id, tenant_id, user_id, session_type, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, 'active', NOW(), NOW())
    `, [sessionId, tenantId, userId, sessionType]);

    console.log(`✅ Created new AI conversation session: ${sessionId}`);

    return {
      id: sessionId,
      tenantId,
      userId,
      title: null,
      sessionType,
      contextSummary: null,
      totalTokensUsed: 0,
      messageCount: 0,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
      lastMessageAt: null
    };
  }

  /**
   * Get a conversation session by ID
   */
  static async getSession(
    sessionId: string,
    includeMessages: boolean = false
  ): Promise<ConversationSession | null> {
    const result = await executeQuery(`
      SELECT
        id, tenant_id, user_id, title, session_type,
        context_summary, total_tokens_used, message_count,
        status, created_at, updated_at, last_message_at
      FROM ai_conversation_sessions
      WHERE id = $1
    `, [sessionId]);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    const session: ConversationSession = {
      id: row.id,
      tenantId: row.tenant_id,
      userId: row.user_id,
      title: row.title,
      sessionType: row.session_type,
      contextSummary: row.context_summary,
      totalTokensUsed: row.total_tokens_used,
      messageCount: row.message_count,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastMessageAt: row.last_message_at
    };

    if (includeMessages) {
      session.messages = await this.getMessages(sessionId);
    }

    return session;
  }

  /**
   * List conversation sessions for a user
   */
  static async listSessions(
    tenantId: string,
    userId: string,
    status: string = 'active',
    limit: number = 50
  ): Promise<ConversationSession[]> {
    const result = await executeQuery(`
      SELECT
        id, tenant_id, user_id, title, session_type,
        context_summary, total_tokens_used, message_count,
        status, created_at, updated_at, last_message_at
      FROM ai_conversation_sessions
      WHERE tenant_id = $1 AND user_id = $2 AND status = $3
      ORDER BY updated_at DESC
      LIMIT $4
    `, [tenantId, userId, status, limit]);

    return result.rows.map(row => ({
      id: row.id,
      tenantId: row.tenant_id,
      userId: row.user_id,
      title: row.title,
      sessionType: row.session_type,
      contextSummary: row.context_summary,
      totalTokensUsed: row.total_tokens_used,
      messageCount: row.message_count,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastMessageAt: row.last_message_at
    }));
  }

  /**
   * Archive a conversation session
   */
  static async archiveSession(sessionId: string): Promise<void> {
    await executeQuery(`
      UPDATE ai_conversation_sessions
      SET status = 'archived', updated_at = NOW()
      WHERE id = $1
    `, [sessionId]);

    console.log(`📦 Archived session: ${sessionId}`);
  }

  /**
   * Delete a conversation session (and all its messages via CASCADE)
   */
  static async deleteSession(sessionId: string): Promise<void> {
    await executeQuery(`
      DELETE FROM ai_conversation_sessions
      WHERE id = $1
    `, [sessionId]);

    console.log(`🗑️  Deleted session: ${sessionId}`);
  }

  /**
   * Add a message to a conversation session
   */
  static async addMessage(
    sessionId: string,
    tenantId: string,
    role: 'user' | 'assistant' | 'system',
    content: string,
    tokenCount: number,
    metadata?: any
  ): Promise<ConversationMessage> {
    const messageId = `ai_msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    await executeQuery(`
      INSERT INTO ai_conversation_messages (
        id, session_id, tenant_id, role, content,
        token_count, agent_type, model_used, metadata, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
    `, [
      messageId,
      sessionId,
      tenantId,
      role,
      content,
      tokenCount,
      metadata?.agentType || null,
      metadata?.modelUsed || null,
      metadata ? JSON.stringify(metadata) : null
    ]);

    // Update session metadata
    await executeQuery(`
      UPDATE ai_conversation_sessions
      SET
        message_count = message_count + 1,
        total_tokens_used = total_tokens_used + $1,
        last_message_at = NOW(),
        updated_at = NOW(),
        title = CASE
          WHEN title IS NULL AND message_count = 0 THEN $2
          ELSE title
        END
      WHERE id = $3
    `, [tokenCount, content.substring(0, 100), sessionId]);

    return {
      id: messageId,
      sessionId,
      tenantId,
      role,
      content,
      tokenCount,
      agentType: metadata?.agentType || null,
      modelUsed: metadata?.modelUsed || null,
      metadata,
      createdAt: new Date()
    };
  }

  /**
   * Get all messages for a session
   */
  static async getMessages(sessionId: string): Promise<ConversationMessage[]> {
    const result = await executeQuery(`
      SELECT
        id, session_id, tenant_id, role, content,
        token_count, agent_type, model_used, metadata, created_at
      FROM ai_conversation_messages
      WHERE session_id = $1
      ORDER BY created_at ASC
    `, [sessionId]);

    return result.rows.map(row => ({
      id: row.id,
      sessionId: row.session_id,
      tenantId: row.tenant_id,
      role: row.role,
      content: row.content,
      tokenCount: row.token_count,
      agentType: row.agent_type,
      modelUsed: row.model_used,
      metadata: row.metadata,
      createdAt: row.created_at
    }));
  }

  /**
   * Clear all messages from a session (but keep the session)
   */
  static async clearMessages(sessionId: string): Promise<void> {
    await executeQuery(`
      DELETE FROM ai_conversation_messages
      WHERE session_id = $1
    `, [sessionId]);

    await executeQuery(`
      UPDATE ai_conversation_sessions
      SET
        message_count = 0,
        total_tokens_used = 0,
        context_summary = NULL,
        updated_at = NOW()
      WHERE id = $1
    `, [sessionId]);

    console.log(`🧹 Cleared all messages from session: ${sessionId}`);
  }

  /**
   * CRITICAL: Get messages that fit within token limit
   *
   * This implements intelligent context window management:
   * 1. Retrieves all messages for the session
   * 2. Works backwards from most recent
   * 3. Accumulates until hitting token limit
   * 4. Optionally summarizes older messages if truncated
   *
   * @returns Messages that fit in context + metadata about truncation
   */
  static async getMessagesWithinTokenLimit(
    sessionId: string,
    options: GetMessagesOptions
  ): Promise<ContextWindow> {
    const { maxTokens, reserveTokens, summarizeWhenFull } = options;
    const availableTokens = maxTokens - reserveTokens;

    // Get all messages ordered by creation time
    const allMessages = await this.getMessages(sessionId);

    if (allMessages.length === 0) {
      return {
        messages: [],
        totalTokens: 0,
        truncated: false
      };
    }

    // Work backwards from most recent message
    const selectedMessages: ConversationMessage[] = [];
    let totalTokens = 0;

    for (let i = allMessages.length - 1; i >= 0; i--) {
      const message = allMessages[i];
      const messageTokens = message.tokenCount || this.estimateTokens(message.content);

      if (totalTokens + messageTokens <= availableTokens) {
        selectedMessages.unshift(message); // Add to front to maintain order
        totalTokens += messageTokens;
      } else {
        // Hit token limit, check if we should summarize
        const truncated = i > 0; // There are older messages we're excluding

        if (truncated && summarizeWhenFull && i > 0) {
          // Summarize the older messages we're excluding
          const oldMessages = allMessages.slice(0, i + 1);
          const summary = await this.summarizeMessages(oldMessages);
          const summaryTokens = this.estimateTokens(summary);

          // Add summary as a system message at the beginning
          selectedMessages.unshift({
            id: `summary_${sessionId}`,
            sessionId,
            tenantId: selectedMessages[0]?.tenantId || '',
            role: 'system',
            content: `[Context Summary of earlier conversation: ${summary}]`,
            tokenCount: summaryTokens,
            agentType: null,
            modelUsed: null,
            metadata: { isSummary: true },
            createdAt: allMessages[0].createdAt
          });

          totalTokens += summaryTokens;
        }

        return {
          messages: selectedMessages,
          totalTokens,
          truncated
        };
      }
    }

    // All messages fit within limit
    return {
      messages: selectedMessages,
      totalTokens,
      truncated: false
    };
  }

  /**
   * Estimate token count for text (rough approximation)
   * Rule of thumb: ~4 characters per token for English text
   */
  static estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /**
   * Summarize a list of messages into a concise context summary
   */
  static async summarizeMessages(messages: ConversationMessage[]): Promise<string> {
    if (messages.length === 0) {
      return '';
    }

    // For now, use a simple heuristic summarization
    // In production, you could call an AI model to generate better summaries
    const userMessages = messages.filter(m => m.role === 'user');
    const topics = new Set<string>();

    // Extract key topics from user messages
    userMessages.forEach(msg => {
      const words = msg.content.toLowerCase().split(/\s+/);
      // Look for potential topic words (nouns, technical terms)
      words.forEach(word => {
        if (word.length > 4 && !['about', 'would', 'could', 'should', 'please'].includes(word)) {
          topics.add(word);
        }
      });
    });

    const topicList = Array.from(topics).slice(0, 5).join(', ');
    const messageCount = messages.length;
    const timespan = this.getTimespan(messages[0].createdAt, messages[messages.length - 1].createdAt);

    return `Earlier in this conversation (${messageCount} messages over ${timespan}), we discussed: ${topicList || 'various topics'}. The conversation covered user inquiries and system responses related to recruitment and candidate management.`;
  }

  /**
   * Get human-readable timespan between two dates
   */
  private static getTimespan(start: Date, end: Date): string {
    const diffMs = new Date(end).getTime() - new Date(start).getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 60) return `${diffMins} minutes`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hours`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} days`;
  }

  /**
   * Update session title (useful for session listing UI)
   */
  static async updateSessionTitle(sessionId: string, title: string): Promise<void> {
    await executeQuery(`
      UPDATE ai_conversation_sessions
      SET title = $1, updated_at = NOW()
      WHERE id = $2
    `, [title, sessionId]);
  }
}

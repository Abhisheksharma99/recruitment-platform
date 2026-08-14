// TypeScript interfaces for conversation memory system

export interface ConversationSession {
  id: string;
  tenantId: string;
  userId: string;
  title: string | null;
  sessionType: string;
  contextSummary: string | null;
  totalTokensUsed: number;
  messageCount: number;
  status: 'active' | 'archived' | 'deleted';
  createdAt: Date;
  updatedAt: Date;
  lastMessageAt: Date | null;
  messages?: ConversationMessage[];
}

export interface ConversationMessage {
  id: string;
  sessionId: string;
  tenantId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  tokenCount: number;
  agentType: string | null;
  modelUsed: string | null;
  metadata: any;
  createdAt: Date;
}

export interface ContextWindow {
  messages: ConversationMessage[];
  totalTokens: number;
  truncated: boolean;
}

export interface GetMessagesOptions {
  maxTokens: number;
  reserveTokens: number;
  summarizeWhenFull: boolean;
}

// Model token limits — re-exported from the central model config
export { MODEL_TOKEN_LIMITS } from '@/lib/ai-models';

/**
 * Database Migration: AI Conversation Memory System
 *
 * Creates tables for storing AI agent conversation sessions and messages.
 * Separate from recruiter-candidate messaging system.
 */

import { Pool } from 'pg';

async function migrateAIConversations() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined
  });

  try {
    console.log('🚀 Starting AI Conversations migration...');

    // Create ai_conversation_sessions table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_conversation_sessions (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        user_id VARCHAR(255) NOT NULL,
        title VARCHAR(500),
        session_type VARCHAR(50) DEFAULT 'chat',
        context_summary TEXT,
        total_tokens_used INTEGER DEFAULT 0,
        message_count INTEGER DEFAULT 0,
        status VARCHAR(50) DEFAULT 'active',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        last_message_at TIMESTAMPTZ,
        CONSTRAINT fk_ai_sess_tenant FOREIGN KEY (tenant_id)
          REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT fk_ai_sess_user FOREIGN KEY (user_id)
          REFERENCES users(id) ON DELETE CASCADE
      );
    `);
    console.log('✅ Created ai_conversation_sessions table');

    // Create ai_conversation_messages table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_conversation_messages (
        id VARCHAR(255) PRIMARY KEY,
        session_id VARCHAR(255) NOT NULL,
        tenant_id VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL,
        content TEXT NOT NULL,
        token_count INTEGER DEFAULT 0,
        agent_type VARCHAR(100),
        model_used VARCHAR(100),
        metadata JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT fk_ai_msg_session FOREIGN KEY (session_id)
          REFERENCES ai_conversation_sessions(id) ON DELETE CASCADE,
        CONSTRAINT fk_ai_msg_tenant FOREIGN KEY (tenant_id)
          REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT chk_ai_msg_role CHECK (role IN ('user', 'assistant', 'system'))
      );
    `);
    console.log('✅ Created ai_conversation_messages table');

    // Create indexes for performance
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_ai_sessions_user_updated
        ON ai_conversation_sessions(user_id, updated_at DESC);
    `);
    console.log('✅ Created index: idx_ai_sessions_user_updated');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_ai_messages_session
        ON ai_conversation_messages(session_id, created_at ASC);
    `);
    console.log('✅ Created index: idx_ai_messages_session');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_ai_sessions_tenant
        ON ai_conversation_sessions(tenant_id, status);
    `);
    console.log('✅ Created index: idx_ai_sessions_tenant');

    console.log('🎉 AI Conversations migration completed successfully!');

  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run migration
if (require.main === module) {
  migrateAIConversations()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

export default migrateAIConversations;

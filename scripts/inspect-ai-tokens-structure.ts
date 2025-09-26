// scripts/inspect-ai-tokens-structure.ts - Inspect ai_tokens JSONB structure
import { executeQuery } from '../lib/db'

async function inspectAITokensStructure() {
  try {
    console.log('🔍 Inspecting ai_tokens JSONB structure...')

    const query = `
      SELECT
        id,
        company_name,
        ai_tokens,
        ai_tokens_used,
        ai_tokens_reset_date
      FROM tenants
      WHERE ai_tokens IS NOT NULL
      LIMIT 3
    `

    const result = await executeQuery(query)

    console.log('📊 AI Tokens structure:')
    result.rows.forEach((row, index) => {
      console.log(`\n--- Tenant ${index + 1}: ${row.company_name} ---`)
      console.log('ai_tokens:', JSON.stringify(row.ai_tokens, null, 2))
      console.log('ai_tokens_used:', row.ai_tokens_used)
      console.log('ai_tokens_reset_date:', row.ai_tokens_reset_date)
    })

  } catch (error) {
    console.error('❌ Error inspecting structure:', error)
  }
}

inspectAITokensStructure()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
// scripts/sync-token-data.ts - Sync JSONB and column token data
import { executeQuery } from '../lib/db'

async function syncTokenData() {
  try {
    console.log('🔄 Syncing token data between JSONB and ai_tokens_used column...')

    // Get all tenants with token data
    const tenantsQuery = `
      SELECT
        id,
        company_name,
        ai_tokens,
        ai_tokens_used,
        ai_tokens_reset_date
      FROM tenants
      WHERE ai_tokens IS NOT NULL
    `

    const result = await executeQuery(tenantsQuery)
    console.log(`📊 Found ${result.rows.length} tenants with token data`)

    let synced = 0
    let errors = 0

    for (const tenant of result.rows) {
      try {
        const aiTokensData = tenant.ai_tokens || {}
        const jsonbUsed = aiTokensData.used_this_month || 0
        const columnUsed = tenant.ai_tokens_used || 0

        console.log(`\n--- ${tenant.company_name} ---`)
        console.log(`JSONB used_this_month: ${jsonbUsed}`)
        console.log(`Column ai_tokens_used: ${columnUsed}`)

        // If there's a significant difference, sync them
        if (Math.abs(jsonbUsed - columnUsed) > 10) {
          console.log(`⚠️  Inconsistency detected! Syncing...`)

          // Use the higher value (more conservative approach)
          const correctUsage = Math.max(jsonbUsed, columnUsed)

          // Update both to match
          const updateQuery = `
            UPDATE tenants
            SET
              ai_tokens_used = $1,
              ai_tokens = jsonb_set(
                ai_tokens,
                '{used_this_month}',
                $1::text::jsonb
              )
            WHERE id = $2
          `

          await executeQuery(updateQuery, [correctUsage, tenant.id])
          console.log(`✅ Synced to ${correctUsage} tokens`)
          synced++

        } else {
          console.log(`✅ Already in sync`)
        }

        // Calculate from usage_history for verification
        const usageHistory = aiTokensData.usage_history || []
        const currentMonth = new Date()
        currentMonth.setDate(1)
        currentMonth.setHours(0, 0, 0, 0)

        const historyUsage = usageHistory
          .filter((entry: any) => new Date(entry.timestamp) >= currentMonth)
          .reduce((sum: number, entry: any) => sum + (entry.tokensUsed || 0), 0)

        console.log(`History calculation: ${historyUsage} tokens`)

        if (Math.abs(historyUsage - columnUsed) > 50) {
          console.log(`⚠️  History doesn't match current usage! History: ${historyUsage}, Current: ${columnUsed}`)
        }

      } catch (error) {
        console.error(`❌ Error processing tenant ${tenant.company_name}:`, error)
        errors++
      }
    }

    console.log(`\n🎉 Sync completed!`)
    console.log(`✅ Synced: ${synced} tenants`)
    console.log(`❌ Errors: ${errors} tenants`)

  } catch (error) {
    console.error('❌ Error syncing token data:', error)
  }
}

// Run the sync if called directly
if (require.main === module) {
  syncTokenData()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error)
      process.exit(1)
    })
}

export { syncTokenData }
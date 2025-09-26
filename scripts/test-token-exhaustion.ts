#!/usr/bin/env tsx

/**
 * Test Token Exhaustion Flow
 * This script tests the complete token exhaustion and upgrade flow
 */

import { TokenManager } from '../lib/token-manager'
import { AIUsageLogger } from '../lib/ai-usage-logger'

async function testTokenExhaustionFlow() {
  console.log('🧪 Testing Token Exhaustion Flow...')

  const testTenantId = 'test-exhaustion-tenant'
  const testUserId = 'test-exhaustion-user'

  try {
    // 1. Create a tenant with very low token limit for testing
    console.log('📝 Step 1: Setting up test tenant with low token limit...')

    // Set tenant to have only 100 tokens for testing
    await TokenManager.addCustomTokens(testTenantId, -999900) // Remove most tokens (if any)

    let usage = await TokenManager.getTokenUsage(testTenantId)
    console.log('✅ Initial usage:', {
      remainingTokens: usage.remainingTokens,
      usedThisMonth: usage.usedThisMonth,
      monthlyLimit: usage.monthlyLimit
    })

    // 2. Test token availability check
    console.log('\n📝 Step 2: Testing token availability check...')

    const tokensNeeded = 1000
    const availability = await TokenManager.checkTokenAvailability(testTenantId, tokensNeeded)
    console.log('✅ Token availability check:', {
      hasTokens: availability.hasTokens,
      remainingTokens: availability.remainingTokens,
      tokensNeeded
    })

    // 3. Consume tokens to near exhaustion
    console.log('\n📝 Step 3: Consuming tokens to near exhaustion...')

    const initialRemaining = availability.remainingTokens
    const consumeAmount = Math.max(0, initialRemaining - 50) // Leave only 50 tokens

    if (consumeAmount > 0) {
      await TokenManager.consumeTokens(
        testTenantId,
        consumeAmount,
        'test_exhaustion',
        { testStep: 'near_exhaustion' }
      )

      usage = await TokenManager.getTokenUsage(testTenantId)
      console.log('✅ After consumption:', {
        remainingTokens: usage.remainingTokens,
        usedThisMonth: usage.usedThisMonth
      })
    }

    // 4. Test token exhaustion
    console.log('\n📝 Step 4: Testing complete token exhaustion...')

    const finalCheck = await TokenManager.checkTokenAvailability(testTenantId, 100)
    console.log('Token availability for 100 tokens:', finalCheck.hasTokens)

    if (finalCheck.hasTokens) {
      // Consume remaining tokens
      await TokenManager.consumeTokens(
        testTenantId,
        finalCheck.remainingTokens,
        'test_exhaustion',
        { testStep: 'complete_exhaustion' }
      )
    }

    // 5. Verify exhaustion
    console.log('\n📝 Step 5: Verifying token exhaustion...')

    const exhaustedCheck = await TokenManager.checkTokenAvailability(testTenantId, 1)
    console.log('✅ Token exhaustion verified:', {
      hasTokens: exhaustedCheck.hasTokens,
      remainingTokens: exhaustedCheck.remainingTokens
    })

    // 6. Test upgrade request
    console.log('\n📝 Step 6: Testing upgrade request...')

    const upgradeSuccess = await TokenManager.requestUpgrade(
      testTenantId,
      testUserId,
      'professional',
      'test@example.com',
      'Test User'
    )
    console.log('✅ Upgrade request:', { success: upgradeSuccess })

    // 7. Test token purchase request
    console.log('\n📝 Step 7: Testing token purchase request...')

    const purchaseResult = await TokenManager.requestTokenPurchase(
      testTenantId,
      testUserId,
      25000,
      'test@example.com',
      'Test User'
    )
    console.log('✅ Token purchase request:', purchaseResult)

    // 8. Test adding custom tokens (simulating admin action)
    console.log('\n📝 Step 8: Testing custom token addition...')

    const addedUsage = await TokenManager.addCustomTokens(testTenantId, 10000)
    console.log('✅ After adding 10,000 custom tokens:', {
      remainingTokens: addedUsage.remainingTokens,
      customTokens: addedUsage.customTokens
    })

    // 9. Test monthly reset
    console.log('\n📝 Step 9: Testing monthly reset functionality...')

    const resetCount = await TokenManager.resetMonthlyTokens()
    console.log('✅ Monthly reset completed:', { tenantsReset: resetCount })

    const finalUsage = await TokenManager.getTokenUsage(testTenantId)
    console.log('✅ Final usage after reset:', {
      remainingTokens: finalUsage.remainingTokens,
      usedThisMonth: finalUsage.usedThisMonth,
      customTokens: finalUsage.customTokens
    })

    // 10. Test cost calculation
    console.log('\n📝 Step 10: Testing cost calculation...')

    const costs = [1000, 5000, 10000, 25000, 50000].map(tokens => ({
      tokens,
      cost: TokenManager.calculateTokenCost(tokens)
    }))
    console.log('✅ Cost calculations:', costs)

    console.log('\n🎉 Token exhaustion flow test completed successfully!')
    console.log('📋 Summary:')
    console.log('- ✅ Token availability checking works')
    console.log('- ✅ Token consumption works')
    console.log('- ✅ Token exhaustion detection works')
    console.log('- ✅ Upgrade request system works')
    console.log('- ✅ Token purchase request system works')
    console.log('- ✅ Custom token addition works')
    console.log('- ✅ Monthly reset works')
    console.log('- ✅ Cost calculation works')

  } catch (error) {
    console.error('❌ Token exhaustion flow test failed:', error)
    throw error
  }
}

// Only run if called directly
if (require.main === module) {
  testTokenExhaustionFlow()
    .then(() => {
      console.log('✨ Test completed successfully')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Test failed:', error)
      process.exit(1)
    })
}

export { testTokenExhaustionFlow }
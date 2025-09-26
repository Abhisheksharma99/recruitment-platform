// lib/token-manager.ts - Comprehensive Token Management Service
import { executeQuery } from "@/lib/db"
import { AIUsageLogger } from "@/lib/ai-usage-logger"

export interface TokenPlan {
  id: string
  name: string
  monthlyLimit: number
  price: number // in INR
  features: string[]
  isCustom?: boolean
}

export interface TokenUsage {
  tenantId: string
  monthlyLimit: number
  usedThisMonth: number
  remainingTokens: number
  resetDate: string
  customTokens: number
  plan: string
  upgradeRequested: boolean
}

export interface UpgradeRequest {
  tenantId: string
  userId: string
  requestedPlan: string
  currentUsage: number
  requestDate: string
  userEmail: string
  userName: string
}

export interface TokenPurchaseRequest {
  tenantId: string
  userId: string
  tokensRequested: number
  totalCost: number // in INR
  userEmail: string
  userName: string
}

export class TokenManager {
  // Token pricing in INR (based on Gemini API pricing: ~$0.075 per 1000 tokens)
  static readonly TOKEN_COST_PER_1000_INR = 6.25 // ≈ $0.075 * 83 (USD to INR)
  static readonly OWNER_EMAIL = "abhisheksharma999r@gmail.com"

  // Predefined plans
  static readonly PLANS: TokenPlan[] = [
    {
      id: 'free',
      name: 'Free Plan',
      monthlyLimit: 50000,
      price: 0,
      features: ['50K tokens/month', 'Basic AI features', 'Community support']
    },
    {
      id: 'starter',
      name: 'Starter Plan',
      monthlyLimit: 200000,
      price: 2499, // INR
      features: ['200K tokens/month', 'All AI features', 'Email support', 'Priority processing']
    },
    {
      id: 'professional',
      name: 'Professional Plan',
      monthlyLimit: 500000,
      price: 4999, // INR
      features: ['500K tokens/month', 'All AI features', 'Priority support', 'Advanced analytics']
    },
    {
      id: 'enterprise',
      name: 'Enterprise Plan',
      monthlyLimit: 1000000,
      price: 9999, // INR
      features: ['1M tokens/month', 'All AI features', 'Dedicated support', 'Custom integrations']
    }
  ]

  /**
   * Get current token usage for a tenant
   */
  static async getTokenUsage(tenantId: string): Promise<TokenUsage> {
    try {
      const result = await executeQuery(
        `SELECT ai_tokens, plan FROM tenants WHERE id = $1`,
        [tenantId]
      )

      if (result.rows.length === 0) {
        throw new Error('Tenant not found')
      }

      const tenant = result.rows[0]
      const tokenData = tenant.ai_tokens || {
        monthly_limit: 50000,
        used_this_month: 0,
        reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
        custom_tokens: 0,
        plan: 'free',
        upgrade_requested: false
      }

      // Check if we need to reset monthly usage
      const resetDate = new Date(tokenData.reset_date)
      const now = new Date()

      if (now >= resetDate) {
        // Reset monthly usage but keep custom tokens
        const newResetDate = new Date(now.getFullYear(), now.getMonth() + 1, 1)
        tokenData.used_this_month = 0
        tokenData.reset_date = newResetDate.toISOString()

        // Update database
        await executeQuery(
          `UPDATE tenants SET ai_tokens = $1 WHERE id = $2`,
          [JSON.stringify(tokenData), tenantId]
        )

        console.log(`🔄 Monthly tokens reset for tenant: ${tenantId}`)
      }

      const totalAvailable = tokenData.monthly_limit + (tokenData.custom_tokens || 0)
      const remaining = Math.max(0, totalAvailable - tokenData.used_this_month)

      return {
        tenantId,
        monthlyLimit: tokenData.monthly_limit,
        usedThisMonth: tokenData.used_this_month,
        remainingTokens: remaining,
        resetDate: tokenData.reset_date,
        customTokens: tokenData.custom_tokens || 0,
        plan: tokenData.plan || 'free',
        upgradeRequested: tokenData.upgrade_requested || false
      }
    } catch (error) {
      console.error('Error getting token usage:', error)
      throw error
    }
  }

  /**
   * Check if tenant has enough tokens for a request
   */
  static async checkTokenAvailability(tenantId: string, tokensNeeded: number): Promise<{
    hasTokens: boolean
    remainingTokens: number
    usage: TokenUsage
  }> {
    const usage = await this.getTokenUsage(tenantId)
    const hasTokens = usage.remainingTokens >= tokensNeeded

    return {
      hasTokens,
      remainingTokens: usage.remainingTokens,
      usage
    }
  }

  /**
   * Consume tokens for a tenant
   */
  static async consumeTokens(
    tenantId: string,
    tokensUsed: number,
    operationType: string,
    details: Record<string, any> = {}
  ): Promise<TokenUsage> {
    try {
      const result = await executeQuery(
        `SELECT ai_tokens FROM tenants WHERE id = $1`,
        [tenantId]
      )

      if (result.rows.length === 0) {
        throw new Error('Tenant not found')
      }

      const tokenData = result.rows[0].ai_tokens || {
        monthly_limit: 50000,
        used_this_month: 0,
        reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
        custom_tokens: 0,
        plan: 'free',
        upgrade_requested: false,
        usage_history: []
      }

      // Update usage
      tokenData.used_this_month = (tokenData.used_this_month || 0) + tokensUsed

      // Add to usage history
      const usageEntry = {
        operation: operationType,
        tokensUsed,
        timestamp: new Date().toISOString(),
        details
      }

      tokenData.usage_history = [...(tokenData.usage_history || []), usageEntry].slice(-100)

      await executeQuery(
        `UPDATE tenants SET ai_tokens = $1 WHERE id = $2`,
        [JSON.stringify(tokenData), tenantId]
      )

      return await this.getTokenUsage(tenantId)
    } catch (error) {
      console.error('Error consuming tokens:', error)
      throw error
    }
  }

  /**
   * Calculate cost for custom tokens in INR
   */
  static calculateTokenCost(tokens: number): number {
    return Math.ceil((tokens / 1000) * this.TOKEN_COST_PER_1000_INR)
  }

  /**
   * Get available plans
   */
  static getAvailablePlans(): TokenPlan[] {
    return this.PLANS
  }

  /**
   * Get plan by ID
   */
  static getPlanById(planId: string): TokenPlan | null {
    return this.PLANS.find(plan => plan.id === planId) || null
  }

  /**
   * Request plan upgrade
   */
  static async requestUpgrade(
    tenantId: string,
    userId: string,
    requestedPlanId: string,
    userEmail: string,
    userName: string
  ): Promise<boolean> {
    try {
      const plan = this.getPlanById(requestedPlanId)
      if (!plan) {
        throw new Error('Invalid plan ID')
      }

      const usage = await this.getTokenUsage(tenantId)

      const upgradeRequest: UpgradeRequest = {
        tenantId,
        userId,
        requestedPlan: requestedPlanId,
        currentUsage: usage.usedThisMonth,
        requestDate: new Date().toISOString(),
        userEmail,
        userName
      }

      // Mark upgrade as requested in tenant data
      const result = await executeQuery(
        `SELECT ai_tokens FROM tenants WHERE id = $1`,
        [tenantId]
      )

      if (result.rows.length > 0) {
        const tokenData = result.rows[0].ai_tokens || {}
        tokenData.upgrade_requested = true
        tokenData.requested_plan = requestedPlanId
        tokenData.upgrade_request_date = new Date().toISOString()

        await executeQuery(
          `UPDATE tenants SET ai_tokens = $1 WHERE id = $2`,
          [JSON.stringify(tokenData), tenantId]
        )
      }

      // Send email notifications
      const EmailNotificationService = (await import('./email-notifications')).default
      const emailService = new EmailNotificationService()

      const ownerEmailSent = await emailService.sendUpgradeRequestNotification(upgradeRequest, plan)
      const userEmailSent = await emailService.sendUserConfirmationEmail(
        userEmail,
        userName,
        'upgrade',
        { planName: plan.name, price: plan.price }
      )

      // Log the upgrade request
      await AIUsageLogger.logUsage({
        tenantId,
        userId,
        operationType: 'upgrade_request',
        tokensUsed: 0,
        success: true,
        requestData: { requestedPlan: requestedPlanId, planName: plan.name },
        responseData: { ownerEmailSent, userEmailSent }
      })

      console.log(`📧 Upgrade request processed for tenant ${tenantId} to ${plan.name}`)

      return true
    } catch (error) {
      console.error('Error requesting upgrade:', error)
      throw error
    }
  }

  /**
   * Request custom token purchase
   */
  static async requestTokenPurchase(
    tenantId: string,
    userId: string,
    tokensRequested: number,
    userEmail: string,
    userName: string
  ): Promise<{ success: boolean; cost: number }> {
    try {
      const cost = this.calculateTokenCost(tokensRequested)

      const purchaseRequest: TokenPurchaseRequest = {
        tenantId,
        userId,
        tokensRequested,
        totalCost: cost,
        userEmail,
        userName
      }

      // Send email notifications
      const EmailNotificationService = (await import('./email-notifications')).default
      const emailService = new EmailNotificationService()

      const ownerEmailSent = await emailService.sendTokenPurchaseNotification(purchaseRequest)
      const userEmailSent = await emailService.sendUserConfirmationEmail(
        userEmail,
        userName,
        'token_purchase',
        { tokens: tokensRequested, cost }
      )

      // Log the purchase request
      await AIUsageLogger.logUsage({
        tenantId,
        userId,
        operationType: 'token_purchase_request',
        tokensUsed: 0,
        success: true,
        requestData: { tokensRequested, cost },
        responseData: { ownerEmailSent, userEmailSent }
      })

      console.log(`💰 Token purchase request processed: ${tokensRequested} tokens for ₹${cost}`)

      return { success: true, cost }
    } catch (error) {
      console.error('Error requesting token purchase:', error)
      throw error
    }
  }

  /**
   * Add custom tokens to tenant (admin function)
   */
  static async addCustomTokens(tenantId: string, tokens: number): Promise<TokenUsage> {
    try {
      const result = await executeQuery(
        `SELECT ai_tokens FROM tenants WHERE id = $1`,
        [tenantId]
      )

      if (result.rows.length === 0) {
        throw new Error('Tenant not found')
      }

      const tokenData = result.rows[0].ai_tokens || {}
      tokenData.custom_tokens = (tokenData.custom_tokens || 0) + tokens

      await executeQuery(
        `UPDATE tenants SET ai_tokens = $1 WHERE id = $2`,
        [JSON.stringify(tokenData), tenantId]
      )

      console.log(`🎁 Added ${tokens} custom tokens to tenant ${tenantId}`)

      return await this.getTokenUsage(tenantId)
    } catch (error) {
      console.error('Error adding custom tokens:', error)
      throw error
    }
  }

  /**
   * Reset monthly tokens for all tenants (cron job function)
   */
  static async resetMonthlyTokens(): Promise<number> {
    try {
      const result = await executeQuery(`
        SELECT id, ai_tokens FROM tenants
        WHERE ai_tokens IS NOT NULL
      `)

      let resetCount = 0
      const now = new Date()

      for (const tenant of result.rows) {
        const tokenData = tenant.ai_tokens
        const resetDate = new Date(tokenData.reset_date)

        if (now >= resetDate) {
          // Reset monthly usage
          tokenData.used_this_month = 0
          tokenData.reset_date = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()
          tokenData.upgrade_requested = false // Reset upgrade request flag

          await executeQuery(
            `UPDATE tenants SET ai_tokens = $1 WHERE id = $2`,
            [JSON.stringify(tokenData), tenant.id]
          )

          resetCount++
        }
      }

      console.log(`🔄 Reset monthly tokens for ${resetCount} tenants`)
      return resetCount
    } catch (error) {
      console.error('Error resetting monthly tokens:', error)
      throw error
    }
  }
}

// Export types for use in other components
export type { TokenUsage, TokenPlan, UpgradeRequest, TokenPurchaseRequest }
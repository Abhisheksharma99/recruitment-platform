import { NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getFeatureById } from "@/lib/features"

type Tier = "free" | "pro" | "enterprise"

const TIER_ORDER: Record<Tier, number> = { free: 0, pro: 1, enterprise: 2 }

const PLAN_LIMITS: Record<Tier, { maxJobs: number; maxUsers: number }> = {
  free: { maxJobs: 5, maxUsers: 10 },
  pro: { maxJobs: 50, maxUsers: 100 },
  enterprise: { maxJobs: 200, maxUsers: 500 },
}

type Resource = "jobs" | "users"

const RESOURCE_QUERIES: Record<Resource, string> = {
  jobs: `SELECT COUNT(*) as count FROM jobs WHERE tenant_id = $1 AND status != 'closed'`,
  users: `SELECT COUNT(*) as count FROM users WHERE tenant_id = $1 AND status != 'inactive'`,
}

interface FeatureCheckResult {
  allowed: boolean
  reason?: string
  requiredTier?: Tier
  currentTier?: Tier
}

interface ResourceCheckResult {
  allowed: boolean
  reason?: string
  currentCount?: number
  limit?: number
}

async function getTenantPlan(tenantId: string): Promise<{ plan: Tier; featuresEnabled: string[] }> {
  const result = await executeQuery(
    `SELECT plan, settings FROM tenants WHERE id = $1`,
    [tenantId]
  )

  if (result.rows.length === 0) {
    return { plan: "free", featuresEnabled: [] }
  }

  const row = result.rows[0]
  const plan = (row.plan || "free") as Tier
  const settings = typeof row.settings === "string" ? JSON.parse(row.settings) : (row.settings || {})
  const featuresEnabled: string[] = settings.featuresEnabled || []

  return { plan, featuresEnabled }
}

/**
 * Check if a tenant has access to a specific feature based on their plan tier
 * or explicit feature overrides (trials, custom plans).
 */
export async function checkFeatureAccess(
  tenantId: string | null,
  featureId: string
): Promise<FeatureCheckResult> {
  // Super admin (tenantId === null) always has access
  if (tenantId === null) {
    return { allowed: true }
  }

  const feature = getFeatureById(featureId)
  if (!feature) {
    return { allowed: true } // Unknown features are allowed by default
  }

  const { plan, featuresEnabled } = await getTenantPlan(tenantId)

  // Allow if feature is explicitly enabled for this tenant (custom override/trial)
  if (featuresEnabled.includes(featureId)) {
    return { allowed: true, currentTier: plan, requiredTier: feature.requiredTier }
  }

  // Check tier level
  const requiredLevel = TIER_ORDER[feature.requiredTier]
  const currentLevel = TIER_ORDER[plan] ?? 0

  if (currentLevel >= requiredLevel) {
    return { allowed: true, currentTier: plan, requiredTier: feature.requiredTier }
  }

  return {
    allowed: false,
    reason: `This feature requires the ${feature.requiredTier} plan. Your current plan is ${plan}.`,
    requiredTier: feature.requiredTier,
    currentTier: plan,
  }
}

/**
 * Check if a tenant has room to create another resource within their plan limits.
 */
export async function checkResourceLimit(
  tenantId: string | null,
  resource: Resource
): Promise<ResourceCheckResult> {
  if (tenantId === null) {
    return { allowed: true }
  }

  const { plan } = await getTenantPlan(tenantId)
  const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.free

  const limitKey = resource === "jobs" ? "maxJobs" : "maxUsers"
  const limit = limits[limitKey]

  const query = RESOURCE_QUERIES[resource]
  const countResult = await executeQuery(query, [tenantId])
  const currentCount = parseInt(countResult.rows[0]?.count ?? "0", 10)

  if (currentCount >= limit) {
    return {
      allowed: false,
      reason: `Your ${plan} plan allows a maximum of ${limit} active ${resource}. You currently have ${currentCount}.`,
      currentCount,
      limit,
    }
  }

  return { allowed: true, currentCount, limit }
}

/**
 * Convenience guard for API routes. Returns null if allowed,
 * or a 403 NextResponse if denied.
 */
export async function requireFeature(
  tenantId: string | null,
  featureId: string
): Promise<NextResponse | null> {
  const result = await checkFeatureAccess(tenantId, featureId)
  if (result.allowed) return null

  return NextResponse.json(
    {
      error: result.reason,
      code: "FEATURE_NOT_AVAILABLE",
      requiredTier: result.requiredTier,
      currentTier: result.currentTier,
    },
    { status: 403 }
  )
}

/**
 * Convenience guard for API routes. Returns null if allowed,
 * or a 403 NextResponse if denied.
 */
export async function requireResourceLimit(
  tenantId: string | null,
  resource: Resource
): Promise<NextResponse | null> {
  const result = await checkResourceLimit(tenantId, resource)
  if (result.allowed) return null

  return NextResponse.json(
    {
      error: result.reason,
      code: "RESOURCE_LIMIT_REACHED",
      currentCount: result.currentCount,
      limit: result.limit,
    },
    { status: 403 }
  )
}

/**
 * Check multiple features at once. Fails on the first denied feature.
 */
export async function requireFeatures(
  tenantId: string | null,
  featureIds: string[]
): Promise<NextResponse | null> {
  for (const featureId of featureIds) {
    const denied = await requireFeature(tenantId, featureId)
    if (denied) return denied
  }
  return null
}

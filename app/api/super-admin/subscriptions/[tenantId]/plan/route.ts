import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile, writeJsonFile } from "@/lib/json-db"

export async function PUT(request: NextRequest, { params }: { params: { tenantId: string } }) {
  try {
    const { plan } = await request.json()

    const tenantsData = await readJsonFile("data/tenants.json")
    const tenantIndex = tenantsData.tenants.findIndex((t: any) => t.id === params.tenantId)

    if (tenantIndex === -1) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    // Update plan and pricing
    const planPricing = {
      free: { price: 0, maxUsers: 10, maxJobs: 5, features: ["basic-matching"] },
      pro: {
        price: 299,
        maxUsers: 100,
        maxJobs: 50,
        features: ["ai-matching", "video-interviews", "advanced-analytics"],
      },
      enterprise: {
        price: 999,
        maxUsers: 500,
        maxJobs: 200,
        features: ["ai-matching", "video-interviews", "advanced-analytics", "custom-integrations"],
      },
    }

    const planConfig = planPricing[plan as keyof typeof planPricing]
    if (!planConfig) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 })
    }

    tenantsData.tenants[tenantIndex].plan = plan
    tenantsData.tenants[tenantIndex].billing.monthlyPrice = planConfig.price
    tenantsData.tenants[tenantIndex].settings.maxUsers = planConfig.maxUsers
    tenantsData.tenants[tenantIndex].settings.maxJobs = planConfig.maxJobs
    tenantsData.tenants[tenantIndex].settings.featuresEnabled = planConfig.features

    await writeJsonFile("data/tenants.json", tenantsData)

    // Log the action
    const auditData = await readJsonFile("data/audit_logs.json")
    auditData.logs.unshift({
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString(),
      action: "subscription_updated",
      byUser: "super_admin_001",
      userName: "Platform Administrator",
      tenantId: params.tenantId,
      companyName: tenantsData.tenants[tenantIndex].companyName,
      details: {
        description: `Subscription plan updated to ${plan}`,
        oldValue: tenantsData.tenants[tenantIndex].plan,
        newValue: plan,
      },
      ipAddress: "10.0.0.1",
      userAgent: "Super Admin Panel",
      severity: "medium",
    })
    await writeJsonFile("data/audit_logs.json", auditData)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to update subscription plan:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

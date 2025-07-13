import { NextResponse } from "next/server"
import { readJsonFile } from "@/lib/json-db"

export async function GET() {
  try {
    const tenantsData = await readJsonFile("data/tenants.json")
    const tenants = tenantsData.tenants || []

    const subscriptions = tenants.map((tenant: any) => ({
      id: `sub_${tenant.id}`,
      tenantId: tenant.id,
      companyName: tenant.companyName,
      plan: tenant.plan,
      status: tenant.subscriptionStatus,
      monthlyPrice: tenant.billing.monthlyPrice,
      nextBillingDate: tenant.billing.nextBillingDate,
      paymentStatus: tenant.billing.paymentStatus,
      trialEndsAt: tenant.billing.trialEndsAt,
      features: tenant.settings.featuresEnabled,
      usage: {
        users: tenant.usage.activeUsers,
        maxUsers: tenant.settings.maxUsers,
        jobs: tenant.usage.jobsPosted,
        maxJobs: tenant.settings.maxJobs,
      },
    }))

    return NextResponse.json({ subscriptions })
  } catch (error) {
    console.error("Failed to fetch subscriptions:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

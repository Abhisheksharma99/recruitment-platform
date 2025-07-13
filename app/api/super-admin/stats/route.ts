import { NextResponse } from "next/server"
import { readJsonFile } from "@/lib/json-db"

export async function GET() {
  try {
    const [tenantsData, usageData] = await Promise.all([
      readJsonFile("data/tenants.json"),
      readJsonFile("data/usage_stats.json"),
    ])

    const tenants = tenantsData.tenants || []
    const stats = usageData.platformStats

    const activeTenants = tenants.filter((t: any) => t.subscriptionStatus === "active").length
    const suspendedTenants = tenants.filter((t: any) => t.subscriptionStatus === "suspended").length
    const totalRevenue = tenants.reduce((sum: number, t: any) => sum + (t.billing?.monthlyPrice || 0), 0)

    return NextResponse.json({
      totalTenants: tenants.length,
      activeTenants,
      suspendedTenants,
      totalUsers: stats.totalUsers,
      totalJobs: stats.totalJobs,
      totalTests: stats.totalTests,
      monthlyRevenue: totalRevenue,
      revenueGrowth: stats.monthlyGrowth?.revenueGrowth || 0,
    })
  } catch (error) {
    console.error("Failed to fetch stats:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

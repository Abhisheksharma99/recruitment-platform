import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile } from "@/lib/json-db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const range = searchParams.get("range") || "30d"

    const [tenantsData, usageData] = await Promise.all([
      readJsonFile("data/tenants.json"),
      readJsonFile("data/usage_stats.json"),
    ])

    const tenants = tenantsData.tenants || []
    const stats = usageData.platformStats

    // Calculate analytics based on range
    const analytics = {
      overview: {
        totalRevenue: tenants.reduce((sum: number, t: any) => sum + (t.billing?.monthlyPrice || 0), 0),
        revenueGrowth: 15.2,
        totalTenants: tenants.length,
        tenantGrowth: 8.5,
        totalUsers: stats.totalUsers,
        userGrowth: 12.3,
        activeUsers: stats.activeUsers,
        activeUserGrowth: 9.7,
      },
      usage: {
        jobsPosted: stats.totalJobs,
        testsAssigned: stats.totalTests,
        applicationsReceived: stats.totalApplications,
        interviewsScheduled: stats.totalInterviews,
      },
      tenantMetrics: {
        averageUsersPerTenant: Math.round(stats.totalUsers / tenants.length),
        averageJobsPerTenant: Math.round(stats.totalJobs / tenants.length),
        tenantRetentionRate: 94.5,
        churnRate: 5.5,
      },
      featureUsage: {
        aiMatching: 78,
        videoInterviews: 65,
        advancedAnalytics: 45,
        customBranding: 32,
      },
    }

    return NextResponse.json(analytics)
  } catch (error) {
    console.error("Failed to fetch analytics:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

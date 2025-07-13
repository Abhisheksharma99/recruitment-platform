import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const limit = searchParams.get("limit")

    let query = `
      SELECT 
        t.id, t.company_id as "companyId", t.company_name as "companyName",
        t.subscription_status as "subscriptionStatus", t.plan, t.admins, 
        t.recruiters, t.candidates, t.settings, t.billing, t.usage,
        t.company_details as "companyDetails", t.created_at as "createdAt",
        t.last_active as "lastActive", t.updated_at as "updatedAt"
      FROM tenants t
      ORDER BY t.created_at DESC
    `

    const queryParams: any[] = []

    if (limit) {
      query += ` LIMIT $1`
      queryParams.push(Number.parseInt(limit))
    }

    const result = await executeQuery(query, queryParams)
    return NextResponse.json({ tenants: result.rows })
  } catch (error) {
    console.error("Failed to fetch tenants:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

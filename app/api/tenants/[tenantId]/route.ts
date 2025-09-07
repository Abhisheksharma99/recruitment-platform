import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"

export async function GET(request: NextRequest, { params }: { params: Promise<{ tenantId: string }> }) {
  try {
    const { tenantId } = await params
    
    const result = await executeQuery(`
      SELECT 
        t.id,
        t.company_name as "companyName",
        t.company_id as "companyId", 
        t.subscription_status as "subscriptionStatus",
        t.plan,
        t.admins,
        t.recruiters,
        t.candidates,
        t.settings,
        t.billing,
        t.usage,
        t.company_details as "companyDetails",
        t.created_at as "createdAt",
        t.last_active as "lastActive",
        t.updated_at as "updatedAt"
      FROM tenants t
      WHERE t.id = $1
    `, [tenantId])
    
    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }
    
    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error('Tenant fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch tenant" }, { status: 500 })
  }
}

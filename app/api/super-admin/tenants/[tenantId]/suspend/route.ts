import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"

export async function POST(request: NextRequest, { params }: { params: { tenantId: string } }) {
  try {
    const result = await executeQuery(`
      UPDATE tenants 
      SET subscription_status = 'suspended', updated_at = $1
      WHERE id = $2
      RETURNING company_name
    `, [new Date().toISOString(), params.tenantId])

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    // Log the action
    await executeQuery(`
      INSERT INTO audit_logs (
        id, timestamp, action, by_user, user_name, tenant_id, company_name,
        details, ip_address, user_agent
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, [
      `log_${Date.now()}`,
      new Date().toISOString(),
      "tenant_suspended",
      "super_admin_001",
      "Platform Administrator",
      params.tenantId,
      result.rows[0].company_name,
      JSON.stringify({ description: "Tenant suspended by super admin" }),
      "10.0.0.1",
      "Super Admin Panel"
    ])

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to suspend tenant:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
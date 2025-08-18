import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { withDataChangeLogging, extractTenantFromParams } from "@/lib/audit-middleware"

async function activateTenantHandler(request: NextRequest, { params }: { params: { tenantId: string } }) {
  const result = await executeQuery(`
    UPDATE tenants 
    SET subscription_status = 'active', updated_at = $1
    WHERE id = $2
    RETURNING company_name, subscription_status as old_status
  `, [new Date().toISOString(), params.tenantId])

  if (result.rows.length === 0) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
  }

  return NextResponse.json({ 
    success: true,
    companyName: result.rows[0].company_name,
    oldStatus: result.rows[0].old_status
  })
}

export const POST = withDataChangeLogging(
  activateTenantHandler,
  "tenant_activated",
  (request, { params }) => ({
    tenantId: params.tenantId,
    resourceType: "tenant",
    resourceId: params.tenantId,
    action: "subscription_status_changed",
    newValue: "active"
  })
)
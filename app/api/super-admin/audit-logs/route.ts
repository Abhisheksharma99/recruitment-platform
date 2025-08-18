import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    // CRITICAL SECURITY: Only super_admin can access audit logs
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden - Super admin access required" }, { status: 403 })
    }
    const { searchParams } = new URL(request.url)
    const search = searchParams.get("search")
    const action = searchParams.get("action")
    const severity = searchParams.get("severity")
    const tenant = searchParams.get("tenant")
    const from = searchParams.get("from")
    const to = searchParams.get("to")

    let whereClause = "WHERE 1=1"
    const queryParams: any[] = []
    let paramIndex = 1

    if (search) {
      whereClause += ` AND (
        details::text ILIKE ${paramIndex} OR 
        user_name ILIKE ${paramIndex} OR 
        company_name ILIKE ${paramIndex}
      )`
      queryParams.push(`%${search}%`)
      paramIndex++
    }

    if (action && action !== "all") {
      whereClause += ` AND action = ${paramIndex}`
      queryParams.push(action)
      paramIndex++
    }

    if (severity && severity !== "all") {
      whereClause += ` AND severity = ${paramIndex}`
      queryParams.push(severity)
      paramIndex++
    }

    if (tenant && tenant !== "all") {
      whereClause += ` AND tenant_id = ${paramIndex}`
      queryParams.push(tenant)
      paramIndex++
    }

    if (from) {
      whereClause += ` AND timestamp >= ${paramIndex}`
      queryParams.push(from)
      paramIndex++
    }

    if (to) {
      whereClause += ` AND timestamp <= ${paramIndex}`
      queryParams.push(to)
      paramIndex++
    }

    const result = await executeQuery(`
      SELECT 
        id, timestamp, action, by_user as "byUser", user_name as "userName",
        tenant_id as "tenantId", company_name as "companyName", details,
        ip_address as "ipAddress", user_agent as "userAgent", severity,
        created_at as "createdAt"
      FROM audit_logs
      ${whereClause}
      ORDER BY timestamp DESC
      LIMIT 100
    `, queryParams)

    return NextResponse.json({ logs: result.rows })
  } catch (error) {
    console.error("Failed to fetch audit logs:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

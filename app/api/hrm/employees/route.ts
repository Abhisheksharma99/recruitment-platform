import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let whereClause = "WHERE 1=1"
    const queryParams: any[] = []
    let paramIndex = 1

    if (user.tenantId) {
      whereClause += ` AND tenant_id = ${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
    }

    const result = await executeQuery(`
      SELECT 
        id, user_id as "userId", tenant_id as "tenantId", name, email,
        department, position, start_date as "startDate", salary,
        manager_id as "managerId", risk_score as "riskScore", skills,
        performance, onboarding_status as "onboardingStatus",
        created_at as "createdAt", updated_at as "updatedAt"
      FROM employees
      ${whereClause}
      ORDER BY created_at DESC
    `, queryParams)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Employees fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
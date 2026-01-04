// app/api/recruiters/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    console.log('=== Recruiters API GET Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching recruiters for tenant: ${user.tenantId}`)

    // Fetch all recruiters and admins in the same tenant
    const result = await executeQuery(`
      SELECT DISTINCT
        u.id,
        u.name,
        u.email,
        u.role,
        c.name as company_name
      FROM users u
      LEFT JOIN companies c ON u.company_id = c.id
      WHERE u.tenant_id = $1
      AND u.role IN ('recruiter', 'admin')
      AND u.id != $2
      ORDER BY u.name ASC
    `, [user.tenantId, user.id])

    const recruiters = result.rows.map(row => ({
      id: row.id,
      name: row.name || 'Unknown',
      email: row.email || '',
      role: row.role || 'recruiter',
      company: row.company_name || 'Company',
    }))

    console.log(`Found ${recruiters.length} recruiters/admins`)

    return NextResponse.json({ recruiters })

  } catch (error) {
    console.error('=== Recruiters API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    return NextResponse.json({
      error: 'Failed to fetch recruiters',
      recruiters: []
    }, { status: 500 })
  }
}

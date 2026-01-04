import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ applicationId: string }> }
) {
  try {
    const { applicationId } = await params
    console.log(`🔄 PATCH Application: ${applicationId}`)

    const user = await getCurrentUser()
    console.log(`👤 Current user: ${user?.id} (${user?.role}) - tenant: ${user?.tenantId}`)

    if (!user) {
      console.log('❌ Unauthorized: No user found')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const updates = await request.json()
    console.log(`📝 Application updates:`, updates)

    const allowedUpdates = ['status']
    const updateFields = Object.keys(updates).filter(key => allowedUpdates.includes(key))

    if (updateFields.length === 0) {
      return NextResponse.json({
        error: "No valid fields to update"
      }, { status: 400 })
    }

    // Build dynamic update query
    const setClause = updateFields.map((field, index) => `${field} = $${index + 2}`).join(', ')
    const values = [applicationId, ...updateFields.map(field => updates[field])]

    // Add tenant check based on user role
    let tenantCheckClause = ""
    let tenantValue = null
    if (user.role !== 'super_admin') {
      tenantCheckClause = ` AND EXISTS (
        SELECT 1 FROM candidates c
        WHERE c.user_id = a.candidate_id
        AND c.tenant_id = $${values.length + 1}
      )`
      tenantValue = user.tenantId
      values.push(tenantValue)
    }

    const query = `
      UPDATE applications a
      SET ${setClause}, updated_at = CURRENT_TIMESTAMP
      WHERE a.id = $1${tenantCheckClause}
      RETURNING a.id, a.status, a.updated_at
    `

    console.log(`🔧 Executing query:`, query)
    console.log(`📊 Query values:`, values)

    const result = await executeQuery(query, values)

    if (result.rows.length === 0) {
      console.log(`❌ Application ${applicationId} not found or access denied`)
      return NextResponse.json({
        error: "Application not found or access denied"
      }, { status: 404 })
    }

    console.log(`✅ Application updated successfully:`, result.rows[0])
    return NextResponse.json({
      success: true,
      message: "Application updated successfully",
      application: result.rows[0]
    })

  } catch (error) {
    console.error('❌ Error updating application:', error)
    return NextResponse.json({
      error: "Failed to update application"
    }, { status: 500 })
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ applicationId: string }> }
) {
  try {
    const { applicationId } = await params
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get application details with job and candidate info
    const query = `
      SELECT
        a.*,
        j.title as job_title,
        j.description as job_description,
        j.location as job_location,
        j.department as job_department,
        j.salary as job_salary,
        c.name as candidate_name
      FROM applications a
      LEFT JOIN jobs j ON a.job_id = j.id
      LEFT JOIN candidates c ON a.candidate_id = c.user_id
      WHERE a.id = $1
      ${user.role !== 'super_admin' ? 'AND c.tenant_id = $2' : ''}
    `

    const values = user.role !== 'super_admin' ? [applicationId, user.tenantId] : [applicationId]
    const result = await executeQuery(query, values)

    if (result.rows.length === 0) {
      return NextResponse.json({
        error: "Application not found"
      }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      application: result.rows[0]
    })

  } catch (error) {
    console.error('Error fetching application:', error)
    return NextResponse.json({
      error: "Failed to fetch application"
    }, { status: 500 })
  }
}
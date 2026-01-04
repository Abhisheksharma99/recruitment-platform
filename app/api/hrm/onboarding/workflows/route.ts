// app/api/hrm/onboarding/workflows/route.ts - Onboarding Workflows API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// GET - Fetch onboarding workflows
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Onboarding Workflows API GET Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const departmentId = searchParams.get('departmentId')

    let query = `
      SELECT
        ow.id,
        ow.tenant_id as "tenantId",
        ow.name,
        ow.description,
        ow.department_id as "departmentId",
        ow.role_type as "roleType",
        ow.is_default as "isDefault",
        ow.status,
        ow.tasks,
        ow.duration_days as "durationDays",
        ow.created_by as "createdBy",
        ow.created_at as "createdAt",
        ow.updated_at as "updatedAt",
        d.name as "departmentName",
        u.name as "creatorName"
      FROM onboarding_workflows ow
      LEFT JOIN departments d ON ow.department_id = d.id
      LEFT JOIN users u ON ow.created_by = u.id
      WHERE ow.tenant_id = $1
    `

    const params: any[] = [user.tenantId]
    let paramIndex = 2

    if (status !== 'all') {
      query += ` AND ow.status = $${paramIndex}`
      params.push(status)
      paramIndex++
    }

    if (departmentId) {
      query += ` AND ow.department_id = $${paramIndex}`
      params.push(departmentId)
      paramIndex++
    }

    query += ` ORDER BY ow.is_default DESC, ow.name ASC`

    const result = await executeQuery(query, params)

    console.log(`Successfully fetched ${result.rows.length} onboarding workflows`)

    return NextResponse.json({
      success: true,
      workflows: result.rows
    })

  } catch (error) {
    console.error('=== Onboarding Workflows API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)

    return NextResponse.json({
      error: "Failed to fetch onboarding workflows",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST - Create new onboarding workflow
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Onboarding Workflows API POST Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check for admin/recruiter role
    if (user.role !== 'admin' && user.role !== 'super_admin' && user.role !== 'recruiter') {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 })
    }

    const body = await request.json()
    const { name, description, departmentId, roleType, isDefault, tasks, durationDays } = body

    if (!name) {
      return NextResponse.json({ error: "Workflow name is required" }, { status: 400 })
    }

    // If setting as default, unset other defaults first
    if (isDefault) {
      await executeQuery(`
        UPDATE onboarding_workflows
        SET is_default = false, updated_at = NOW()
        WHERE tenant_id = $1 AND is_default = true
      `, [user.tenantId])
    }

    const workflowId = `workflow_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    const insertResult = await executeQuery(`
      INSERT INTO onboarding_workflows (
        id, tenant_id, name, description, department_id, role_type,
        is_default, status, tasks, duration_days, created_by,
        created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
      RETURNING *
    `, [
      workflowId,
      user.tenantId,
      name,
      description || null,
      departmentId || null,
      roleType || null,
      isDefault || false,
      'active',
      JSON.stringify(tasks || []),
      durationDays || 30,
      user.id
    ])

    console.log(`Successfully created onboarding workflow: ${workflowId}`)

    return NextResponse.json({
      success: true,
      message: "Onboarding workflow created successfully",
      workflow: insertResult.rows[0]
    }, { status: 201 })

  } catch (error) {
    console.error('=== Onboarding Workflows API POST Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)

    return NextResponse.json({
      error: "Failed to create onboarding workflow",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

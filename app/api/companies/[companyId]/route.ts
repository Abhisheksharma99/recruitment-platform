import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: Promise<{ companyId: string }> }) {
  try {
    const { companyId } = await params
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Admin access required" }, { status: 401 })
    }

    let whereClause = "WHERE id = $1"
    const queryParams = [companyId]
    
    // Tenant isolation - tenant admins can only access their own companies
    if (user.role === "admin" && user.tenantId) {
      whereClause += " AND tenant_id = $2"
      queryParams.push(user.tenantId)
    }

    const result = await executeQuery(`
      SELECT id, name, location, industry, description, website, size, founded,
             company_size as "companySize", tenant_id as "tenantId", 
             created_at as "createdAt", updated_at as "updatedAt"
      FROM companies ${whereClause}
    `, queryParams)

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 })
    }

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error('Company fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch company" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ companyId: string }> }) {
  try {
    const { companyId } = await params
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Admin access required" }, { status: 401 })
    }

    const updateData = await request.json()

    let whereClause = "WHERE id = $1"
    let paramCount = 10
    const queryParams = [
      companyId,
      updateData.name,
      updateData.location,
      updateData.industry,
      updateData.description,
      updateData.website,
      updateData.size,
      updateData.founded,
      updateData.size, // Use size for company_size as well
      new Date().toISOString()
    ]
    
    // Tenant isolation - tenant admins can only update their own companies
    if (user.role === "admin" && user.tenantId) {
      whereClause += ` AND tenant_id = $${paramCount + 1}`
      queryParams.push(user.tenantId)
    }

    const result = await executeQuery(`
      UPDATE companies 
      SET name = $2, location = $3, industry = $4, description = $5,
          website = $6, size = $7, founded = $8, company_size = $9, updated_at = $10
      ${whereClause}
      RETURNING 
        id, name, location, industry, description, website, size, founded,
        company_size as "companySize", tenant_id as "tenantId", 
        created_at as "createdAt", updated_at as "updatedAt"
    `, queryParams)

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 })
    }

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error('Company update error:', error)
    return NextResponse.json({ error: "Failed to update company" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ companyId: string }> }) {
  try {
    const { companyId } = await params
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Admin access required" }, { status: 401 })
    }

    let whereClause = "WHERE id = $1"
    const queryParams = [companyId]
    
    // Tenant isolation - tenant admins can only delete their own companies
    if (user.role === "admin" && user.tenantId) {
      whereClause += " AND tenant_id = $2"
      queryParams.push(user.tenantId)
    }
    
    const checkResult = await executeQuery(
      `SELECT id, name FROM companies ${whereClause}`,
      queryParams
    )

    if (checkResult.rows.length === 0) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 })
    }

    await executeQuery(`DELETE FROM companies ${whereClause}`, queryParams)

    return NextResponse.json({ 
      message: "Company deleted successfully",
      deletedCompany: checkResult.rows[0]
    })
  } catch (error) {
    console.error('Company deletion error:', error)
    return NextResponse.json({ error: "Failed to delete company" }, { status: 500 })
  }
}

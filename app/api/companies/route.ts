// app/api/companies/route.ts - Companies List API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Companies API GET Started ===')
    
    // Check authentication
    const user = await getCurrentUser()
    if (!user) {
      console.log('Unauthorized access attempt')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching companies for user: ${user.email} with role: ${user.role}`)

    // Build dynamic query based on user role
    let whereClause = "WHERE 1=1"
    const queryParams: any[] = []
    let paramIndex = 1

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all companies
      console.log('Super admin accessing all companies')
    } else if (user.role === "admin" && user.tenantId) {
      // Tenant admin can see companies in their tenant (client companies)
      whereClause += ` AND tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`Tenant admin accessing companies for tenant: ${user.tenantId}`)
    } else {
      // Other roles cannot access company list
      whereClause += ` AND 1=0`
      console.log('User cannot access company list - no tenant or insufficient permissions')
    }

    // Query to get companies
    const result = await executeQuery(`
      SELECT 
        id, 
        name, 
        industry,
        location,
        website,
        description,
        size,
        founded,
        company_size as "companySize",
        tenant_id as "tenantId",
        created_at as "createdAt", 
        updated_at as "updatedAt"
      FROM companies 
      ${whereClause}
      ORDER BY name ASC
    `, queryParams)

    console.log(`Successfully fetched ${result.rows.length} companies for ${user.role}`)

    return NextResponse.json({ 
      companies: result.rows,
      total: result.rows.length,
      currentUser: {
        role: user.role,
        companyId: user.companyId
      }
    })
    
  } catch (error) {
    console.error('=== Companies API GET Error ===')
    const dbError = error as Error
    console.error('Error type:', dbError.constructor.name)
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch companies. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Companies API POST Started ===')
    
    const user = await getCurrentUser()
    if (!user || (user.role !== "super_admin" && user.role !== "admin")) {
      return NextResponse.json({ error: "Admin access required" }, { status: 401 })
    }

    // For tenant admins, ensure they have a tenant ID
    if (user.role === "admin" && !user.tenantId) {
      return NextResponse.json({ error: "No tenant association found" }, { status: 400 })
    }

    const companyData = await request.json()
    console.log('Creating company with data:', companyData)
    
    // Validation
    if (!companyData.name) {
      return NextResponse.json({ 
        error: "Company name is required" 
      }, { status: 400 })
    }

    // Check if company name already exists
    const existingCompany = await executeQuery(
      'SELECT id FROM companies WHERE LOWER(name) = LOWER($1)', 
      [companyData.name]
    )
    
    if (existingCompany.rows.length > 0) {
      return NextResponse.json({ 
        error: "A company with this name already exists",
        code: "DUPLICATE_NAME"
      }, { status: 409 })
    }

    // Generate company ID
    const companyId = `company-${Date.now()}`
    const currentTimestamp = new Date().toISOString()
    
    // Determine tenant ID - super admin can set it, tenant admin uses their own
    const tenantId = user.role === "super_admin" ? companyData.tenantId || null : user.tenantId

    // Insert new company
    const result = await executeQuery(`
      INSERT INTO companies (
        id, name, industry, location, website, description, 
        size, founded, company_size, tenant_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING 
        id, name, industry, location, website, description,
        size, founded, company_size as "companySize", tenant_id as "tenantId", 
        created_at as "createdAt", updated_at as "updatedAt"
    `, [
      companyId,
      companyData.name,
      companyData.industry || null,
      companyData.location || null,
      companyData.website || null,
      companyData.description || null,
      companyData.size || null,
      companyData.founded || null,
      companyData.size || null, // Use size for company_size as well
      tenantId,
      currentTimestamp,
      currentTimestamp
    ])

    const newCompany = result.rows[0]
    console.log(`Successfully created company: ${newCompany.id}`)
    
    return NextResponse.json({
      success: true,
      message: "Company created successfully",
      company: newCompany
    }, { status: 201 })
    
  } catch (error) {
    console.error('=== Companies API POST Error ===')
    const dbError = error as any
    
    if (dbError.code === '23505') {
      return NextResponse.json({ 
        error: "A company with this name already exists",
        code: "DUPLICATE_NAME"
      }, { status: 409 })
    }
    
    return NextResponse.json({ 
      error: "Failed to create company. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}
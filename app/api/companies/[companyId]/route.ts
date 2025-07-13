import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: { companyId: string } }) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await executeQuery(`
      SELECT id, name, location, industry, description, website, size, founded,
             created_at as "createdAt", updated_at as "updatedAt"
      FROM companies WHERE id = $1
    `, [params.companyId])

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 })
    }

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error('Company fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch company" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: { companyId: string } }) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const updateData = await request.json()

    const result = await executeQuery(`
      UPDATE companies 
      SET name = $2, location = $3, industry = $4, description = $5,
          website = $6, size = $7, founded = $8, updated_at = $9
      WHERE id = $1
      RETURNING 
        id, name, location, industry, description, website, size, founded,
        created_at as "createdAt", updated_at as "updatedAt"
    `, [
      params.companyId,
      updateData.name,
      updateData.location,
      updateData.industry,
      updateData.description,
      updateData.website,
      updateData.size,
      updateData.founded,
      new Date().toISOString()
    ])

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 })
    }

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error('Company update error:', error)
    return NextResponse.json({ error: "Failed to update company" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { companyId: string } }) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const checkResult = await executeQuery(
      'SELECT id, name FROM companies WHERE id = $1',
      [params.companyId]
    )

    if (checkResult.rows.length === 0) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 })
    }

    await executeQuery('DELETE FROM companies WHERE id = $1', [params.companyId])

    return NextResponse.json({ 
      message: "Company deleted successfully",
      deletedCompany: checkResult.rows[0]
    })
  } catch (error) {
    console.error('Company deletion error:', error)
    return NextResponse.json({ error: "Failed to delete company" }, { status: 500 })
  }
}

import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await executeQuery(`
      SELECT id, name, location, industry, description, website, size, founded, 
             created_at as "createdAt", updated_at as "updatedAt"
      FROM companies 
      ORDER BY created_at DESC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error('Companies fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch companies" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const companyData = await request.json()
    const companyId = `comp_${Date.now()}`
    const currentTimestamp = new Date().toISOString()

    const result = await executeQuery(`
      INSERT INTO companies (
        id, name, location, industry, description, website, size, founded,
        created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING 
        id, name, location, industry, description, website, size, founded,
        created_at as "createdAt", updated_at as "updatedAt"
    `, [
      companyId,
      companyData.name,
      companyData.location || null,
      companyData.industry || null,
      companyData.description || null,
      companyData.website || null,
      companyData.size || null,
      companyData.founded || null,
      currentTimestamp,
      currentTimestamp
    ])

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error('Company creation error:', error)
    return NextResponse.json({ error: "Failed to create company" }, { status: 500 })
  }
}
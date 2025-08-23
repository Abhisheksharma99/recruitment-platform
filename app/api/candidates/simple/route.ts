import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    console.log('=== Simple Candidates API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized or no tenant" }, { status: 401 })
    }

    // Only allow admin, recruiter, and super_admin to access candidate list
    if (!["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden - Insufficient permissions" }, { status: 403 })
    }

    console.log(`Fetching simple candidate list for user: ${user.email} with role: ${user.role}`)

    // Simple, fast query to get only essential candidate info
    let baseQuery = `
      SELECT 
        c.id,
        c.name,
        c.email,
        c.location,
        c.experience
      FROM candidates c
      WHERE c.tenant_id = $1
      ORDER BY c.name ASC
    `

    const queryParams = [user.tenantId]

    console.log('Executing simple candidate query...')
    const result = await executeQuery(baseQuery, queryParams)

    // Simple data transformation
    const candidates = result.rows.map(candidate => ({
      id: candidate.id,
      name: candidate.name || 'Unknown',
      email: candidate.email || '',
      location: candidate.location || '',
      experience: candidate.experience || 0
    }))

    console.log(`Successfully fetched ${candidates.length} candidates (simple)`)

    return NextResponse.json({
      candidates,
      count: candidates.length
    })

  } catch (error) {
    console.error('=== Simple Candidates API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch candidates",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}
// app/api/pipeline/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    console.log('=== Pipeline API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching pipeline for user: ${user.email} with role: ${user.role}`)

    // Check permissions
    if (!['admin', 'recruiter', 'super_admin', 'hiring_manager'].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const jobFilter = searchParams.get('job') || 'all'
    const searchTerm = searchParams.get('search') || ''

    // Define pipeline stages with their corresponding statuses
    const stageDefinitions = [
      {
        id: "unassigned",
        name: "Unassigned",
        color: "bg-gray-100 border-gray-200",
        statuses: ['unassigned'],
        allowedActions: ['view', 'assign_job', 'note', 'email']
      },
      {
        id: "applied",
        name: "Applied",
        color: "bg-blue-100 border-blue-200",
        statuses: ['applied', 'new'],
        allowedActions: ['view', 'move', 'note', 'email']
      },
      {
        id: "screening",
        name: "Phone Screening", 
        color: "bg-yellow-100 border-yellow-200",
        statuses: ['screening', 'phone_screening'],
        allowedActions: ['view', 'move', 'note', 'schedule', 'email']
      },
      {
        id: "technical",
        name: "Technical Interview",
        color: "bg-purple-100 border-purple-200", 
        statuses: ['technical_interview', 'technical'],
        allowedActions: ['view', 'move', 'note', 'schedule', 'feedback', 'email']
      },
      {
        id: "final",
        name: "Final Interview",
        color: "bg-orange-100 border-orange-200",
        statuses: ['final_interview', 'final'],
        allowedActions: ['view', 'move', 'note', 'offer', 'email']
      },
      {
        id: "offer",
        name: "Offer Extended", 
        color: "bg-green-100 border-green-200",
        statuses: ['offered', 'offer_extended'],
        allowedActions: ['view', 'note', 'follow_up', 'email']
      },
      {
        id: "hired",
        name: "Hired",
        color: "bg-emerald-100 border-emerald-200",
        statuses: ['hired', 'accepted'],
        allowedActions: ['view', 'note', 'email']
      }
    ]

    // Build the main query to get candidates with their latest applications
    let baseQuery = `
      WITH candidate_latest_application AS (
        SELECT DISTINCT ON (c.id)
          c.id as candidate_id,
          c.name,
          c.email, 
          c.phone,
          c.location,
          c.experience,
          c.skills,
          c.resume_url,
          c.created_at,
          c.updated_at,
          a.id as application_id,
          a.status as application_status,
          a.applied_at,
          a.updated_at as status_updated_at,
          j.id as job_id,
          j.title as job_title,
          j.description as job_description,
          comp.name as company_name,
          -- Check if starred by current user
          (
            SELECT EXISTS(
              SELECT 1 FROM candidate_stars cs 
              WHERE cs.candidate_id = c.id AND cs.recruiter_id = $1
            )
          ) as starred,
          -- Calculate rating
          COALESCE(
            (
              SELECT AVG(
                CASE 
                  WHEN a2.status = 'hired' THEN 5.0
                  WHEN a2.status = 'offered' THEN 4.5
                  WHEN a2.status = 'final_interview' THEN 4.0
                  WHEN a2.status = 'technical_interview' THEN 3.5
                  WHEN a2.status = 'screening' THEN 3.0
                  WHEN a2.status = 'applied' THEN 2.5
                  ELSE 2.0
                END
              )
              FROM applications a2
              WHERE a2.candidate_id = c.user_id
            ), 
            3.0
          ) as rating
        FROM candidates c
        LEFT JOIN applications a ON c.user_id = a.candidate_id
        LEFT JOIN jobs j ON a.job_id = j.id
        LEFT JOIN companies comp ON j.company_id = comp.id
        WHERE 1=1
    `

    const queryParams: any[] = [user.id]
    let paramIndex = 2

    // Role-based access control
    if (user.role === "recruiter") {
      baseQuery += ` AND (
        c.tenant_id = $${paramIndex} OR 
        EXISTS (
          SELECT 1 FROM applications a2
          LEFT JOIN jobs j2 ON a2.job_id = j2.id
          WHERE a2.candidate_id = c.user_id 
          AND (j2.posted_by = $1 OR j2.recruiter_id = $1)
        )
      )`
      queryParams.push(user.tenantId)
      paramIndex++
    } else if (user.role === "admin" || user.role === "hiring_manager") {
      baseQuery += ` AND c.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
    }

    // Job filter
    if (jobFilter !== 'all') {
      baseQuery += ` AND j.id = $${paramIndex}`
      queryParams.push(jobFilter)
      paramIndex++
    }

    // Search filter
    if (searchTerm) {
      baseQuery += ` AND (
        LOWER(c.name) LIKE LOWER($${paramIndex}) OR
        LOWER(c.email) LIKE LOWER($${paramIndex}) OR
        LOWER(j.title) LIKE LOWER($${paramIndex})
      )`
      queryParams.push(`%${searchTerm}%`)
      paramIndex++
    }

    baseQuery += `
        ORDER BY c.id, a.updated_at DESC NULLS LAST, a.applied_at DESC NULLS LAST
      )
      SELECT * FROM candidate_latest_application
      ORDER BY status_updated_at DESC NULLS LAST, applied_at DESC NULLS LAST, candidate_id
    `

    console.log('Executing pipeline query with params:', queryParams)
    const result = await executeQuery(baseQuery, queryParams)

    // Helper function to safely parse JSON
    const safeJsonParse = (value: any) => {
      if (!value) return []
      if (Array.isArray(value)) return value
      if (typeof value === 'string') {
        try {
          return JSON.parse(value)
        } catch (e) {
          return []
        }
      }
      return []
    }

    // Transform candidates data and ensure uniqueness
    const candidatesMap = new Map()
    
    result.rows.forEach(row => {
      // Only keep the latest status for each candidate
      if (!candidatesMap.has(row.candidate_id)) {
        candidatesMap.set(row.candidate_id, {
          id: row.candidate_id,
          name: row.name || 'Unknown',
          email: row.email,
          phone: row.phone || '',
          title: `${row.experience || 0} years experience`,
          avatar: `/api/candidates/${row.candidate_id}/avatar`,
          appliedDate: row.applied_at || row.created_at,
          jobTitle: row.job_title || 'No Job Applied',
          // FIX: Correctly assign stage - use 'unassigned' for candidates without applications
          stage: row.application_status || 'unassigned',
          rating: Math.round((parseFloat(row.rating) || 3.0) * 10) / 10,
          notes: `Professional with ${row.experience || 0} years of experience.`,
          nextAction: getNextAction(row.application_status),
          nextActionDate: getNextActionDate(row.status_updated_at),
          resumeUrl: row.resume_url,
          status: row.application_status || 'unassigned',
          skills: safeJsonParse(row.skills),
          experience: `${row.experience || 0} years`,
          location: row.location || 'Not specified',
          starred: row.starred || false,
          applicationId: row.application_id,
          jobId: row.job_id
        })
      }
    })

    const candidatesData = Array.from(candidatesMap.values())

    // Group candidates by stage with special handling for unassigned
    const stages = stageDefinitions.map(stageDef => ({
      id: stageDef.id,
      name: stageDef.name,
      color: stageDef.color,
      allowedActions: stageDef.allowedActions,
      candidates: candidatesData.filter(candidate => {
        // Special handling for unassigned stage
        if (stageDef.id === 'unassigned') {
          return candidate.stage === 'unassigned'
        }
        // Regular handling for other stages
        return stageDef.statuses.includes(candidate.stage.toLowerCase())
      })
    }))

    // No need to add candidates separately since they're already handled in the main query

    // Get available jobs for filtering
    const jobsQuery = user.role === "recruiter" 
      ? `SELECT id, title FROM jobs WHERE posted_by = $1 OR recruiter_id = $1 ORDER BY created_at DESC`
      : `SELECT id, title FROM jobs WHERE tenant_id = $1 ORDER BY created_at DESC`
    
    const jobsResult = await executeQuery(jobsQuery, [user.role === "recruiter" ? user.id : user.tenantId])
    const availableJobs = jobsResult.rows

    const stageBreakdown = stages.map(stage => `${stage.name}: ${stage.candidates.length}`).join(', ')
    console.log(`Pipeline stage breakdown: ${stageBreakdown}`)
    console.log(`Successfully fetched pipeline with ${candidatesData.length} unique candidates across ${stages.length} stages`)

    return NextResponse.json({
      stages,
      availableJobs,
      stats: {
        total: candidatesData.length,
        byStage: stages.reduce((acc, stage) => {
          acc[stage.id] = stage.candidates.length
          return acc
        }, {} as Record<string, number>)
      }
    })

  } catch (error) {
    console.error('=== Pipeline API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)
    
    return NextResponse.json({ 
      error: "Failed to fetch pipeline data",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// Helper function to get candidates without any applications (no longer needed since main query handles it)
async function getCandidatesWithoutApplications(user: any, additionalParams: any[]) {
  // This function is no longer needed as the main query now properly handles
  // candidates without applications by using LEFT JOIN and setting stage to 'unassigned'
  return []
}

// Helper functions
function getNextAction(status: string): string {
  switch (status?.toLowerCase()) {
    case 'unassigned':
    case null:
    case undefined:
      return 'Assign to job position'
    case 'applied':
    case 'new':
      return 'Schedule phone screening'
    case 'screening':
    case 'phone_screening':
      return 'Schedule technical interview'
    case 'technical_interview':
    case 'technical':
      return 'Schedule final interview'
    case 'final_interview':
    case 'final':
      return 'Prepare offer letter'
    case 'offered':
    case 'offer_extended':
      return 'Follow up on offer status'
    case 'hired':
    case 'accepted':
      return 'Complete onboarding'
    default:
      return 'Review application'
  }
}

function getNextActionDate(statusUpdatedAt: string): string | null {
  if (!statusUpdatedAt) return null
  
  const updated = new Date(statusUpdatedAt)
  const nextDate = new Date(updated)
  nextDate.setDate(nextDate.getDate() + 3) // Add 3 days
  
  return nextDate.toISOString()
}
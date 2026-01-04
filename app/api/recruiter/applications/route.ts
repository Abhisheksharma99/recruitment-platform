// app/api/recruiter/applications/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    console.log('=== Recruiter Applications API GET Started ===')

    const user = await getCurrentUser()
    if (!user || user.role !== 'recruiter') {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching applications for recruiter: ${user.email}`)

    // Fetch all applications for jobs posted by this recruiter
    const applicationsResult = await executeQuery(`
      SELECT
        a.id,
        a.status,
        a.applied_at,
        a.ai_match_score,
        a.culture_fit_score,
        a.pipeline,
        u.name as candidate_name,
        u.email as candidate_email,
        u.phone as candidate_phone,
        u.resume_url,
        j.title as job_title
      FROM applications a
      INNER JOIN jobs j ON a.job_id = j.id
      LEFT JOIN users u ON a.candidate_id = u.id
      WHERE j.posted_by = $1 OR j.recruiter_id = $1
      ORDER BY a.applied_at DESC
    `, [user.id])

    const applications = applicationsResult.rows.map(row => {
      // Map database status to UI status
      let uiStatus = row.status || 'applied'

      // Determine stage based on status
      let stage = 'initial'
      if (row.status === 'screening' || row.status === 'shortlisted') {
        stage = 'screening'
      } else if (row.status === 'interview_scheduled') {
        stage = 'technical_interview'
        uiStatus = 'interview'
      } else if (row.status === 'offer') {
        stage = 'offer_extended'
        uiStatus = 'offer'
      } else if (row.status === 'hired') {
        stage = 'hired'
        uiStatus = 'hired'
      } else if (row.status === 'rejected') {
        stage = 'rejected'
        uiStatus = 'rejected'
      } else if (row.status === 'applied') {
        stage = 'initial'
        uiStatus = 'screening'
      }

      return {
        id: row.id,
        candidateName: row.candidate_name || 'Unknown Candidate',
        candidateEmail: row.candidate_email || 'No email',
        candidatePhone: row.candidate_phone || 'No phone',
        jobTitle: row.job_title || 'Unknown Job',
        status: uiStatus,
        appliedDate: row.applied_at,
        stage,
        score: row.ai_match_score ? Math.round(parseFloat(row.ai_match_score)) : undefined,
        resume: row.resume_url || undefined,
      }
    })

    console.log(`Found ${applications.length} applications for recruiter`)

    return NextResponse.json({ applications })

  } catch (error) {
    console.error('=== Recruiter Applications API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    return NextResponse.json({
      error: 'Failed to fetch applications',
      applications: []
    }, { status: 500 })
  }
}

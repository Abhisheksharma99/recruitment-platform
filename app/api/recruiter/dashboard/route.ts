// app/api/recruiter/dashboard/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// Helper function to format time ago
function formatTimeAgo(date: Date): string {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / (1000 * 60))
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays === 1) return 'Yesterday'
  return `${diffDays}d ago`
}

export async function GET(request: NextRequest) {
  try {
    console.log('=== Recruiter Dashboard API GET Started ===')

    const user = await getCurrentUser()
    if (!user || user.role !== 'recruiter') {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching recruiter dashboard for user: ${user.email}`)

    // Calculate start of current month
    const startOfMonth = new Date()
    startOfMonth.setDate(1)
    startOfMonth.setHours(0, 0, 0, 0)
    const startOfMonthISO = startOfMonth.toISOString()

    // Initialize stats
    let stats = {
      activeJobs: 0,
      totalApplications: 0,
      interviewsScheduled: 0,
      candidatesHired: 0,
      avgTimeToHire: 0,
      responseRate: 0,
    }

    let pipeline: any[] = []
    let interviews: any[] = []
    let jobPostings: any[] = []

    try {
      // 1. Get active jobs count for this recruiter
      const activeJobsResult = await executeQuery(`
        SELECT COUNT(*) as count
        FROM jobs
        WHERE status = 'active'
        AND (posted_by = $1 OR recruiter_id = $1)
      `, [user.id])
      stats.activeJobs = parseInt(activeJobsResult.rows[0]?.count || '0')
    } catch (error) {
      console.error('Error fetching active jobs:', error)
    }

    try {
      // 2. Get total applications for recruiter's jobs
      const totalApplicationsResult = await executeQuery(`
        SELECT COUNT(*) as count
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        WHERE j.posted_by = $1 OR j.recruiter_id = $1
      `, [user.id])
      stats.totalApplications = parseInt(totalApplicationsResult.rows[0]?.count || '0')
    } catch (error) {
      console.error('Error fetching total applications:', error)
    }

    try {
      // 3. Get interviews scheduled (upcoming)
      const interviewsResult = await executeQuery(`
        SELECT COUNT(*) as count
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        WHERE (j.posted_by = $1 OR j.recruiter_id = $1)
        AND a.status = 'interview_scheduled'
      `, [user.id])
      stats.interviewsScheduled = parseInt(interviewsResult.rows[0]?.count || '0')
    } catch (error) {
      console.error('Error fetching interviews scheduled:', error)
    }

    try {
      // 4. Get candidates hired this month
      const hiredResult = await executeQuery(`
        SELECT COUNT(*) as count
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        WHERE (j.posted_by = $1 OR j.recruiter_id = $1)
        AND a.status = 'hired'
        AND a.updated_at >= $2
      `, [user.id, startOfMonthISO])
      stats.candidatesHired = parseInt(hiredResult.rows[0]?.count || '0')
    } catch (error) {
      console.error('Error fetching hired candidates:', error)
    }

    try {
      // 5. Calculate avg time to hire
      const avgTimeResult = await executeQuery(`
        SELECT
          AVG(EXTRACT(EPOCH FROM (a.updated_at - a.applied_at)) / 86400) as avg_days
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        WHERE (j.posted_by = $1 OR j.recruiter_id = $1)
        AND a.status = 'hired'
        AND a.applied_at IS NOT NULL
        AND a.updated_at IS NOT NULL
        AND a.updated_at > a.applied_at
      `, [user.id])
      const avgDays = parseFloat(avgTimeResult.rows[0]?.avg_days || '0')
      stats.avgTimeToHire = avgDays > 0 ? Math.round(avgDays) : 0
    } catch (error) {
      console.error('Error calculating avg time to hire:', error)
    }

    try {
      // 6. Calculate response rate (applications that moved past 'applied' status)
      const responseResult = await executeQuery(`
        SELECT
          COUNT(*) as total,
          COUNT(CASE WHEN a.status != 'applied' THEN 1 END) as responded
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        WHERE (j.posted_by = $1 OR j.recruiter_id = $1)
      `, [user.id])
      const total = parseInt(responseResult.rows[0]?.total || '0')
      const responded = parseInt(responseResult.rows[0]?.responded || '0')
      stats.responseRate = total > 0 ? Math.round((responded / total) * 100) : 0
    } catch (error) {
      console.error('Error calculating response rate:', error)
    }

    try {
      // 7. Get pipeline data - candidates at different stages for each job
      const pipelineResult = await executeQuery(`
        SELECT
          j.id,
          j.title as job,
          COUNT(CASE WHEN a.status = 'applied' THEN 1 END) as applied,
          COUNT(CASE WHEN a.status = 'screening' OR a.status = 'shortlisted' THEN 1 END) as screening,
          COUNT(CASE WHEN a.status = 'interview_scheduled' THEN 1 END) as interview,
          COUNT(CASE WHEN a.status = 'offer' THEN 1 END) as offer
        FROM jobs j
        LEFT JOIN applications a ON j.id = a.job_id
        WHERE j.status = 'active'
        AND (j.posted_by = $1 OR j.recruiter_id = $1)
        GROUP BY j.id, j.title
        ORDER BY j.created_at DESC
        LIMIT 5
      `, [user.id])

      pipeline = pipelineResult.rows.map(row => ({
        id: row.id,
        job: row.job || 'Untitled Job',
        candidates: {
          applied: parseInt(row.applied || '0'),
          screening: parseInt(row.screening || '0'),
          interview: parseInt(row.interview || '0'),
          offer: parseInt(row.offer || '0'),
        }
      }))
    } catch (error) {
      console.error('Error fetching pipeline:', error)
    }

    try {
      // 8. Get upcoming interviews - using pipeline data
      const interviewsResult = await executeQuery(`
        SELECT
          a.id,
          u.name as candidate,
          j.title as job,
          a.pipeline,
          a.status,
          a.updated_at
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        LEFT JOIN users u ON a.candidate_id = u.id
        WHERE (j.posted_by = $1 OR j.recruiter_id = $1)
        AND a.status = 'interview_scheduled'
        ORDER BY a.updated_at DESC
        LIMIT 10
      `, [user.id])

      interviews = interviewsResult.rows.map(row => {
        // Try to extract interview info from pipeline
        let interviewType = 'Interview'
        let interviewTime = 'TBD'

        try {
          if (row.pipeline) {
            const pipelineData = typeof row.pipeline === 'string' ? JSON.parse(row.pipeline) : row.pipeline
            interviewType = pipelineData.interviewType || pipelineData.type || 'Interview'
            if (pipelineData.interviewDate) {
              interviewTime = new Date(pipelineData.interviewDate).toLocaleString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit'
              })
            }
          }
        } catch (e) {
          console.error('Error parsing pipeline for interview:', e)
        }

        return {
          id: row.id,
          candidate: row.candidate || 'Unknown Candidate',
          job: row.job || 'Unknown Job',
          time: interviewTime,
          type: interviewType,
          status: row.status === 'interview_scheduled' ? 'confirmed' : 'pending'
        }
      })
    } catch (error) {
      console.error('Error fetching interviews:', error)
    }

    try {
      // 9. Get job postings
      const jobPostingsResult = await executeQuery(`
        SELECT
          j.id,
          j.title,
          j.status,
          j.created_at,
          j.expires_at,
          COUNT(a.id) as application_count
        FROM jobs j
        LEFT JOIN applications a ON j.id = a.job_id
        WHERE j.posted_by = $1 OR j.recruiter_id = $1
        GROUP BY j.id, j.title, j.status, j.created_at, j.expires_at
        ORDER BY j.created_at DESC
        LIMIT 10
      `, [user.id])

      jobPostings = jobPostingsResult.rows.map(row => ({
        id: row.id,
        title: row.title || 'Untitled Job',
        status: row.status === 'active' ? 'Active' : row.status === 'draft' ? 'Draft' : 'Closed',
        applications: parseInt(row.application_count || '0'),
        posted: row.created_at ? formatTimeAgo(new Date(row.created_at)) : 'Unknown',
        expires: row.expires_at ? formatTimeAgo(new Date(row.expires_at)) : 'No expiry'
      }))
    } catch (error) {
      console.error('Error fetching job postings:', error)
    }

    const responseData = {
      stats,
      pipeline,
      interviews,
      jobPostings
    }

    console.log(`Successfully fetched recruiter dashboard for ${user.email}`)

    return NextResponse.json(responseData)

  } catch (error) {
    console.error('=== Recruiter Dashboard API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    // Return fallback empty data
    const fallbackData = {
      stats: {
        activeJobs: 0,
        totalApplications: 0,
        interviewsScheduled: 0,
        candidatesHired: 0,
        avgTimeToHire: 0,
        responseRate: 0,
      },
      pipeline: [],
      interviews: [],
      jobPostings: []
    }

    return NextResponse.json(fallbackData)
  }
}

// app/api/candidate/dashboard/route.ts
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
  const diffWeeks = Math.floor(diffDays / 7)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins} minutes ago`
  if (diffHours < 24) return `${diffHours} hours ago`
  if (diffDays === 1) return '1 day ago'
  if (diffDays < 7) return `${diffDays} days ago`
  if (diffWeeks === 1) return '1 week ago'
  if (diffWeeks < 4) return `${diffWeeks} weeks ago`
  return new Date(date).toLocaleDateString()
}

export async function GET(request: NextRequest) {
  try {
    console.log('=== Candidate Dashboard API GET Started ===')

    const user = await getCurrentUser()
    if (!user || user.role !== 'candidate') {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching candidate dashboard for user: ${user.email}`)

    // Initialize stats
    let stats = {
      appliedJobs: 0,
      interviewsScheduled: 0,
      profileViews: 0,
      responseRate: 0,
      profileCompletion: 0,
    }

    let applications: any[] = []
    let interviews: any[] = []
    let recommendedJobs: any[] = []

    try {
      // 1. Get applied jobs count
      const appliedJobsResult = await executeQuery(`
        SELECT COUNT(*) as count
        FROM applications
        WHERE candidate_id = $1
      `, [user.id])
      stats.appliedJobs = parseInt(appliedJobsResult.rows[0]?.count || '0')
    } catch (error) {
      console.error('Error fetching applied jobs:', error)
    }

    try {
      // 2. Get interviews scheduled
      const interviewsResult = await executeQuery(`
        SELECT COUNT(*) as count
        FROM applications
        WHERE candidate_id = $1
        AND status = 'interview_scheduled'
      `, [user.id])
      stats.interviewsScheduled = parseInt(interviewsResult.rows[0]?.count || '0')
    } catch (error) {
      console.error('Error fetching interviews scheduled:', error)
    }

    try {
      // 3. Get profile views (if you have a tracking table)
      // For now, we'll use a placeholder or calculate from job matches
      const profileViewsResult = await executeQuery(`
        SELECT COUNT(DISTINCT j.posted_by) as count
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        WHERE a.candidate_id = $1
        AND a.status != 'applied'
      `, [user.id])
      stats.profileViews = parseInt(profileViewsResult.rows[0]?.count || '0') * 3 // Multiplier for estimate
    } catch (error) {
      console.error('Error fetching profile views:', error)
    }

    try {
      // 4. Calculate response rate
      const responseResult = await executeQuery(`
        SELECT
          COUNT(*) as total,
          COUNT(CASE WHEN status != 'applied' THEN 1 END) as responded
        FROM applications
        WHERE candidate_id = $1
      `, [user.id])
      const total = parseInt(responseResult.rows[0]?.total || '0')
      const responded = parseInt(responseResult.rows[0]?.responded || '0')
      stats.responseRate = total > 0 ? Math.round((responded / total) * 100) : 0
    } catch (error) {
      console.error('Error calculating response rate:', error)
    }

    try {
      // 5. Calculate profile completion
      const userProfileResult = await executeQuery(`
        SELECT
          name,
          email,
          phone,
          resume_url,
          skills,
          experience,
          education
        FROM users
        WHERE id = $1
      `, [user.id])

      if (userProfileResult.rows.length > 0) {
        const profile = userProfileResult.rows[0]
        let completionScore = 0
        const totalFields = 7

        if (profile.name) completionScore++
        if (profile.email) completionScore++
        if (profile.phone) completionScore++
        if (profile.resume_url) completionScore++
        if (profile.skills && profile.skills.length > 0) completionScore++
        if (profile.experience) completionScore++
        if (profile.education) completionScore++

        stats.profileCompletion = Math.round((completionScore / totalFields) * 100)
      }
    } catch (error) {
      console.error('Error calculating profile completion:', error)
    }

    try {
      // 6. Get recent applications
      const applicationsResult = await executeQuery(`
        SELECT
          a.id,
          j.title as job,
          c.name as company,
          a.status,
          a.applied_at
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        LEFT JOIN companies c ON j.company_id = c.id
        WHERE a.candidate_id = $1
        ORDER BY a.applied_at DESC
        LIMIT 10
      `, [user.id])

      applications = applicationsResult.rows.map(row => {
        let statusColor: "default" | "secondary" | "outline" | "destructive" = "secondary"
        let displayStatus = row.status || 'Applied'

        switch (row.status) {
          case 'interview_scheduled':
            statusColor = 'default'
            displayStatus = 'Interview Scheduled'
            break
          case 'shortlisted':
            statusColor = 'default'
            displayStatus = 'Shortlisted'
            break
          case 'screening':
            statusColor = 'secondary'
            displayStatus = 'Under Review'
            break
          case 'applied':
            statusColor = 'outline'
            displayStatus = 'Application Sent'
            break
          case 'rejected':
            statusColor = 'destructive'
            displayStatus = 'Rejected'
            break
          case 'hired':
            statusColor = 'default'
            displayStatus = 'Hired'
            break
          case 'offer':
            statusColor = 'default'
            displayStatus = 'Offer Received'
            break
        }

        return {
          id: row.id,
          job: row.job || 'Unknown Job',
          company: row.company || 'Unknown Company',
          status: displayStatus,
          applied: formatTimeAgo(new Date(row.applied_at)),
          statusColor
        }
      })
    } catch (error) {
      console.error('Error fetching applications:', error)
    }

    try {
      // 7. Get upcoming interviews - using pipeline data
      const interviewsResult = await executeQuery(`
        SELECT
          a.id,
          j.title as job,
          c.name as company,
          a.pipeline,
          a.updated_at,
          u.name as interviewer
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        LEFT JOIN companies c ON j.company_id = c.id
        LEFT JOIN users u ON j.posted_by = u.id
        WHERE a.candidate_id = $1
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
          job: row.job || 'Unknown Job',
          company: row.company || 'Unknown Company',
          time: interviewTime,
          type: interviewType,
          interviewer: row.interviewer || 'HR Team'
        }
      })
    } catch (error) {
      console.error('Error fetching interviews:', error)
    }

    try {
      // 8. Get recommended jobs based on user's skills and preferences
      // First get user skills
      const userSkillsResult = await executeQuery(`
        SELECT skills
        FROM users
        WHERE id = $1
      `, [user.id])

      const userSkills = userSkillsResult.rows[0]?.skills || []

      // Get jobs that match user skills and are active
      const recommendedJobsResult = await executeQuery(`
        SELECT
          j.id,
          j.title as job,
          c.name as company,
          j.location,
          j.salary_range as salary,
          j.created_at,
          j.required_skills
        FROM jobs j
        LEFT JOIN companies c ON j.company_id = c.id
        WHERE j.status = 'active'
        AND j.id NOT IN (
          SELECT job_id FROM applications WHERE candidate_id = $1
        )
        ORDER BY j.created_at DESC
        LIMIT 10
      `, [user.id])

      recommendedJobs = recommendedJobsResult.rows.map(row => {
        // Calculate match percentage based on skill overlap
        let matchScore = 75 // Base score
        if (userSkills.length > 0 && row.required_skills) {
          const jobSkills = Array.isArray(row.required_skills) ? row.required_skills : []
          const matchingSkills = userSkills.filter((skill: string) =>
            jobSkills.some((jSkill: string) => jSkill.toLowerCase().includes(skill.toLowerCase()))
          )
          matchScore = Math.min(95, 60 + (matchingSkills.length * 10))
        }

        return {
          id: row.id,
          job: row.job || 'Unknown Job',
          company: row.company || 'Unknown Company',
          location: row.location || 'Remote',
          salary: row.salary || 'Competitive',
          match: matchScore,
          posted: formatTimeAgo(new Date(row.created_at))
        }
      }).sort((a, b) => b.match - a.match)
    } catch (error) {
      console.error('Error fetching recommended jobs:', error)
    }

    const responseData = {
      stats,
      applications,
      interviews,
      recommendedJobs
    }

    console.log(`Successfully fetched candidate dashboard for ${user.email}`)

    return NextResponse.json(responseData)

  } catch (error) {
    console.error('=== Candidate Dashboard API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    // Return fallback empty data
    const fallbackData = {
      stats: {
        appliedJobs: 0,
        interviewsScheduled: 0,
        profileViews: 0,
        responseRate: 0,
        profileCompletion: 0,
      },
      applications: [],
      interviews: [],
      recommendedJobs: []
    }

    return NextResponse.json(fallbackData)
  }
}

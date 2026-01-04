// app/api/candidate/applications/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    console.log('=== Candidate Applications API GET Started ===')

    const user = await getCurrentUser()
    if (!user || user.role !== 'candidate') {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching applications for candidate: ${user.email}`)

    // Fetch all applications for this candidate
    const applicationsResult = await executeQuery(`
      SELECT
        a.id,
        a.status,
        a.applied_at,
        a.updated_at,
        a.pipeline,
        j.title as job_title,
        c.name as company_name
      FROM applications a
      INNER JOIN jobs j ON a.job_id = j.id
      LEFT JOIN companies c ON j.company_id = c.id
      WHERE a.candidate_id = $1
      ORDER BY a.applied_at DESC
    `, [user.id])

    const applications = applicationsResult.rows.map(row => {
      // Map database status to UI status
      let uiStatus = 'applied'
      if (row.status === 'interview_scheduled') {
        uiStatus = 'interview'
      } else if (row.status === 'offer') {
        uiStatus = 'offer'
      } else if (row.status === 'rejected') {
        uiStatus = 'rejected'
      } else if (row.status === 'hired') {
        uiStatus = 'offer' // Show as offer/success
      } else if (row.status === 'screening' || row.status === 'shortlisted') {
        uiStatus = 'screening'
      }

      // Parse pipeline to get stages
      let stages = [
        { name: "Application Submitted", completed: true, date: row.applied_at },
        { name: "Resume Screening", completed: false },
        { name: "Technical Assessment", completed: false },
        { name: "Interview", completed: false },
        { name: "Final Interview", completed: false },
        { name: "Decision", completed: false },
      ]

      // Parse pipeline JSON to get additional stage info if available
      let pipelineData = null
      try {
        if (row.pipeline && typeof row.pipeline === 'string') {
          pipelineData = JSON.parse(row.pipeline)
        } else if (row.pipeline && typeof row.pipeline === 'object') {
          pipelineData = row.pipeline
        }
      } catch (e) {
        console.error('Error parsing pipeline:', e)
      }

      // Update stages based on status
      if (row.status === 'screening' || row.status === 'shortlisted') {
        stages[1].completed = true
        stages[1].date = row.updated_at
      }
      if (row.status === 'interview_scheduled') {
        stages[1].completed = true
        stages[2].completed = true
        stages[3].completed = true
        stages[3].date = row.updated_at
      }
      if (row.status === 'offer' || row.status === 'hired') {
        stages = stages.map((stage, idx) => ({
          ...stage,
          completed: idx < 5,
          date: stage.date || (idx < 5 ? row.updated_at : undefined)
        }))
        stages[5].completed = true
        stages[5].date = row.updated_at
      }
      if (row.status === 'rejected') {
        // Mark all stages up to decision as completed
        stages[5].completed = true
        stages[5].date = row.updated_at
      }

      // Generate next steps based on status and pipeline data
      let nextSteps
      let feedback
      if (pipelineData) {
        feedback = pipelineData.notes || pipelineData.feedback
      }

      if (row.status === 'interview_scheduled') {
        nextSteps = 'Prepare for your upcoming interview. Check your email for details.'
      } else if (row.status === 'offer') {
        nextSteps = 'Review the offer letter and respond within the specified timeframe.'
      } else if (row.status === 'screening') {
        nextSteps = 'Your application is being reviewed. We will contact you soon.'
      }

      return {
        id: row.id,
        jobTitle: row.job_title || 'Unknown Job',
        company: row.company_name || 'Unknown Company',
        status: uiStatus,
        appliedDate: row.applied_at,
        lastUpdated: row.updated_at,
        stages,
        feedback: feedback || undefined,
        nextSteps
      }
    })

    console.log(`Found ${applications.length} applications for candidate`)

    return NextResponse.json({ applications })

  } catch (error) {
    console.error('=== Candidate Applications API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    return NextResponse.json({
      error: 'Failed to fetch applications',
      applications: []
    }, { status: 500 })
  }
}

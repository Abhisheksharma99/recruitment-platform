// app/api/dashboard/stats/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    console.log('=== Dashboard Stats API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching dashboard stats for user: ${user.email} with role: ${user.role}`)

    // Calculate start of current month for monthly stats
    const startOfMonth = new Date()
    startOfMonth.setDate(1)
    startOfMonth.setHours(0, 0, 0, 0)
    const startOfMonthISO = startOfMonth.toISOString()

    // Initialize stats with default values
    let stats = {
      totalUsers: 0,
      activeJobs: 0,
      totalApplications: 0,
      hiredThisMonth: 0,
      revenue: 0,
      avgTimeToHire: 0, // Will be calculated dynamically from actual hired candidates
    }

    // Initialize recent data arrays
    let recentApplications: any[] = []
    let activeJobsData: any[] = []
    let newUsersData: any[] = []

    try {
      // 1. Get total users count
      let totalUsersQuery = "SELECT COUNT(*) as count FROM users WHERE 1=1"
      let totalUsersParams: any[] = []

      if (user.role === "admin" && user.tenantId) {
        totalUsersQuery += " AND tenant_id = $1"
        totalUsersParams = [user.tenantId]
      } else if (user.role === "recruiter" && user.tenantId) {
        totalUsersQuery += " AND tenant_id = $1"
        totalUsersParams = [user.tenantId]
      }

      const totalUsersResult = await executeQuery(totalUsersQuery, totalUsersParams)
      stats.totalUsers = parseInt(totalUsersResult.rows[0]?.count || '0')

    } catch (error) {
      console.error('Error fetching total users:', error)
    }

    try {
      // 2. Get active jobs count
      let activeJobsQuery = "SELECT COUNT(*) as count FROM jobs WHERE status = 'active'"
      let activeJobsParams: any[] = []

      if (user.role === "admin" && user.tenantId) {
        activeJobsQuery += " AND tenant_id = $1"
        activeJobsParams = [user.tenantId]
      } else if (user.role === "recruiter") {
        activeJobsQuery += " AND (posted_by = $1 OR recruiter_id = $1)"
        activeJobsParams = [user.id]
      }

      const activeJobsResult = await executeQuery(activeJobsQuery, activeJobsParams)
      stats.activeJobs = parseInt(activeJobsResult.rows[0]?.count || '0')

    } catch (error) {
      console.error('Error fetching active jobs:', error)
    }

    try {
      // 3. Get total applications count
      let totalApplicationsQuery = "SELECT COUNT(*) as count FROM applications WHERE 1=1"
      let totalApplicationsParams: any[] = []

      if (user.tenantId) {
        totalApplicationsQuery += " AND tenant_id = $1"
        totalApplicationsParams = [user.tenantId]
      }

      const totalApplicationsResult = await executeQuery(totalApplicationsQuery, totalApplicationsParams)
      stats.totalApplications = parseInt(totalApplicationsResult.rows[0]?.count || '0')

    } catch (error) {
      console.error('Error fetching total applications:', error)
    }

    try {
      // 4. Get hired this month count
      let hiredThisMonthQuery = "SELECT COUNT(*) as count FROM applications WHERE status = 'hired' AND updated_at >= $1"
      let hiredThisMonthParams: any[] = [startOfMonthISO]

      if (user.tenantId) {
        hiredThisMonthQuery += " AND tenant_id = $2"
        hiredThisMonthParams.push(user.tenantId)
      }

      const hiredThisMonthResult = await executeQuery(hiredThisMonthQuery, hiredThisMonthParams)
      stats.hiredThisMonth = parseInt(hiredThisMonthResult.rows[0]?.count || '0')

    } catch (error) {
      console.error('Error fetching hired this month:', error)
    }

    try {
      // 5. Calculate revenue (from tenant subscription/billing data)
      if (user.tenantId) {
        const revenueResult = await executeQuery(`
          SELECT 
            COALESCE((billing->>'monthlyPrice')::numeric, 0) * 12 as revenue
          FROM tenants 
          WHERE id = $1
        `, [user.tenantId])
        
        stats.revenue = parseFloat(revenueResult.rows[0]?.revenue || '0')
      }
    } catch (error) {
      console.error('Error fetching revenue:', error)
    }

    try {
      // 6. Calculate average time to hire (in days) - only from actual hired candidates
      let avgTimeToHireQuery = `
        SELECT 
          COUNT(*) as hired_count,
          AVG(
            EXTRACT(EPOCH FROM (updated_at - applied_at)) / 86400
          ) as avg_days
        FROM applications 
        WHERE status = 'hired' 
        AND applied_at IS NOT NULL 
        AND updated_at IS NOT NULL
        AND updated_at > applied_at
      `
      let avgTimeToHireParams: any[] = []

      if (user.tenantId) {
        avgTimeToHireQuery += " AND tenant_id = $1"
        avgTimeToHireParams = [user.tenantId]
      }

      const avgTimeToHireResult = await executeQuery(avgTimeToHireQuery, avgTimeToHireParams)
      const result = avgTimeToHireResult.rows[0]
      const hiredCount = parseInt(result?.hired_count || '0')
      const avgDays = parseFloat(result?.avg_days || '0')

      // Only show average if we have actual hired candidates, otherwise show 0
      if (hiredCount > 0 && avgDays > 0) {
        stats.avgTimeToHire = Math.round(avgDays)
      } else {
        stats.avgTimeToHire = 0 // No hired candidates yet
      }

      console.log(`Average time to hire calculation: ${hiredCount} hired candidates, ${avgDays} avg days`)

    } catch (error) {
      console.error('Error fetching avg time to hire:', error)
      stats.avgTimeToHire = 0 // Default to 0 if calculation fails
    }

    try {
      // 7. Get recent applications
      let recentApplicationsQuery = `
        SELECT 
          a.id, a.status, a.applied_at,
          u.name as candidate_name,
          j.title as job_title,
          c.name as company_name,
          CASE 
            WHEN a.applied_at >= NOW() - INTERVAL '1 hour' THEN 
              COALESCE(EXTRACT(MINUTE FROM NOW() - a.applied_at)::text, '0') || ' minutes ago'
            WHEN a.applied_at >= NOW() - INTERVAL '1 day' THEN 
              COALESCE(EXTRACT(HOUR FROM NOW() - a.applied_at)::text, '0') || ' hours ago'
            ELSE 
              COALESCE(EXTRACT(DAY FROM NOW() - a.applied_at)::text, '0') || ' days ago'
          END as time_ago
        FROM applications a
        LEFT JOIN users u ON a.candidate_id = u.id
        LEFT JOIN jobs j ON a.job_id = j.id
        LEFT JOIN companies c ON j.company_id = c.id
        WHERE 1=1
      `
      let recentApplicationsParams: any[] = []

      if (user.tenantId) {
        recentApplicationsQuery += " AND a.tenant_id = $1"
        recentApplicationsParams = [user.tenantId]
      }

      recentApplicationsQuery += " ORDER BY a.applied_at DESC LIMIT 4"

      const recentApplicationsResult = await executeQuery(recentApplicationsQuery, recentApplicationsParams)
      
      recentApplications = recentApplicationsResult.rows.map(app => ({
        id: app.id,
        name: app.candidate_name || 'Unknown Candidate',
        job: app.job_title || 'Unknown Job',
        status: app.status === 'applied' ? 'Under Review' : 
               app.status === 'shortlisted' ? 'Shortlisted' :
               app.status === 'interview_scheduled' ? 'Interview Scheduled' :
               app.status === 'hired' ? 'Hired' : 
               'Under Review',
        time: app.time_ago || 'Recently'
      }))

    } catch (error) {
      console.error('Error fetching recent applications:', error)
    }

    try {
      // 8. Get active jobs with application counts
      let activeJobsDetailQuery = `
        SELECT 
          j.id, j.title,
          COUNT(a.id) as application_count,
          CASE 
            WHEN COUNT(a.id) >= 50 THEN 85
            WHEN COUNT(a.id) >= 30 THEN 75
            WHEN COUNT(a.id) >= 20 THEN 60
            WHEN COUNT(a.id) >= 10 THEN 40
            ELSE 25
          END as progress_percentage
        FROM jobs j
        LEFT JOIN applications a ON j.id = a.job_id
        WHERE j.status = 'active'
      `
      let activeJobsDetailParams: any[] = []

      if (user.role === "admin" && user.tenantId) {
        activeJobsDetailQuery += " AND j.tenant_id = $1"
        activeJobsDetailParams = [user.tenantId]
      } else if (user.role === "recruiter") {
        activeJobsDetailQuery += " AND (j.posted_by = $1 OR j.recruiter_id = $1)"
        activeJobsDetailParams = [user.id]
      }

      activeJobsDetailQuery += " GROUP BY j.id, j.title ORDER BY j.created_at DESC LIMIT 4"

      const activeJobsDetailResult = await executeQuery(activeJobsDetailQuery, activeJobsDetailParams)
      
      activeJobsData = activeJobsDetailResult.rows.map(job => ({
        id: job.id,
        title: job.title || 'Untitled Job',
        applications: parseInt(job.application_count || '0'),
        progress: parseInt(job.progress_percentage || '25')
      }))

    } catch (error) {
      console.error('Error fetching active jobs detail:', error)
    }

    try {
      // 9. Get new users
      let newUsersQuery = `
        SELECT 
          u.id, u.name, u.role, u.created_at,
          COALESCE(c.name, 'No Company') as company_name,
          CASE 
            WHEN u.created_at >= NOW() - INTERVAL '1 hour' THEN 
              COALESCE(EXTRACT(MINUTE FROM NOW() - u.created_at)::text, '0') || ' minutes ago'
            WHEN u.created_at >= NOW() - INTERVAL '1 day' THEN 
              COALESCE(EXTRACT(HOUR FROM NOW() - u.created_at)::text, '0') || ' hours ago'
            ELSE 
              COALESCE(EXTRACT(DAY FROM NOW() - u.created_at)::text, '0') || ' days ago'
          END as time_ago
        FROM users u
        LEFT JOIN companies c ON u.company_id = c.id
        WHERE 1=1
      `
      let newUsersParams: any[] = []

      if (user.role === "admin" && user.tenantId) {
        newUsersQuery += " AND u.tenant_id = $1"
        newUsersParams = [user.tenantId]
      } else if (user.role === "recruiter" && user.tenantId) {
        newUsersQuery += " AND u.tenant_id = $1"
        newUsersParams = [user.tenantId]
      }

      newUsersQuery += " ORDER BY u.created_at DESC LIMIT 4"

      const newUsersResult = await executeQuery(newUsersQuery, newUsersParams)
      
      newUsersData = newUsersResult.rows.map(user => ({
        id: user.id,
        name: user.name || 'Unknown User',
        role: user.role || 'candidate',
        company: user.company_name || 'Freelancer',
        time: user.time_ago || 'Recently'
      }))

    } catch (error) {
      console.error('Error fetching new users:', error)
    }

    const responseData = {
      stats,
      recentData: {
        applications: recentApplications,
        activeJobs: activeJobsData,
        newUsers: newUsersData
      }
    }

    console.log(`Successfully fetched dashboard stats for ${user.role}:`, JSON.stringify(stats, null, 2))
    
    return NextResponse.json(responseData)
    
  } catch (error) {
    console.error('=== Dashboard Stats API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)
    
    // Return a fallback response with empty data
    const fallbackData = {
      stats: {
        totalUsers: 0,
        activeJobs: 0,
        totalApplications: 0,
        hiredThisMonth: 0,
        revenue: 0,
        avgTimeToHire: 0, // Dynamic calculation, 0 if no hired candidates
      },
      recentData: {
        applications: [],
        activeJobs: [],
        newUsers: []
      }
    }
    
    return NextResponse.json(fallbackData)
  }
}
// Create this file: /api/super-admin/tenants/[tenantId]/data-counts/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    console.log('=== Data Counts API Started ===')
    
    // Check authentication
    const user = await getCurrentUser()
    if (!user || user.role !== "super_admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { tenantId } = await params
    console.log('Fetching data counts for tenant:', tenantId)
    
    // Check if tenant exists
    const tenantResult = await executeQuery(
      'SELECT id FROM tenants WHERE id = $1', 
      [tenantId]
    )
    
    if (tenantResult.rows.length === 0) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    const counts = {
      candidates: 0,
      users: 0,
      jobs: 0,
      applications: 0,
      auditLogs: 0,
      notifications: 0
    }

    // Get candidates count
    try {
      const candidatesResult = await executeQuery(
        'SELECT COUNT(*) as count FROM candidates WHERE tenant_id = $1',
        [tenantId]
      )
      counts.candidates = parseInt(candidatesResult.rows[0].count)
    } catch (error) {
      console.log('No candidates table or error:', error.message)
    }

    // Get users count
    try {
      const usersResult = await executeQuery(
        'SELECT COUNT(*) as count FROM users WHERE tenant_id = $1',
        [tenantId]
      )
      counts.users = parseInt(usersResult.rows[0].count)
    } catch (error) {
      console.log('Error getting users count:', error.message)
    }

    // Get jobs count
    try {
      const jobsResult = await executeQuery(
        'SELECT COUNT(*) as count FROM jobs WHERE tenant_id = $1',
        [tenantId]
      )
      counts.jobs = parseInt(jobsResult.rows[0].count)
    } catch (error) {
      console.log('No jobs table or error:', error.message)
    }

    // Get applications count
    try {
      const applicationsResult = await executeQuery(
        'SELECT COUNT(*) as count FROM applications WHERE tenant_id = $1',
        [tenantId]
      )
      counts.applications = parseInt(applicationsResult.rows[0].count)
    } catch (error) {
      console.log('No applications table or error:', error.message)
    }

    // Get audit logs count
    try {
      const auditLogsResult = await executeQuery(
        'SELECT COUNT(*) as count FROM audit_logs WHERE tenant_id = $1',
        [tenantId]
      )
      counts.auditLogs = parseInt(auditLogsResult.rows[0].count)
    } catch (error) {
      console.log('No audit_logs table or error:', error.message)
    }

    // Get notifications count
    try {
      const notificationsResult = await executeQuery(
        'SELECT COUNT(*) as count FROM notifications WHERE tenant_id = $1',
        [tenantId]
      )
      counts.notifications = parseInt(notificationsResult.rows[0].count)
    } catch (error) {
      console.log('No notifications table or error:', error.message)
    }

    console.log('Data counts:', counts)
    return NextResponse.json(counts)
    
  } catch (error) {
    console.error('Data counts error:', error)
    return NextResponse.json({ 
      error: "Failed to fetch data counts",
      details: error.message
    }, { status: 500 })
  }
}
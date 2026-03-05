import { type NextRequest, NextResponse } from "next/server"
import { executeQuery, getClient } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    console.log('=== Tenant Deletion API Started ===')

    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only super admin can delete tenants
    if (user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { tenantId } = await params

    // Get database client for transaction
    const client = await getClient()
    
    try {
      await client.query('BEGIN')
      
      console.log(`Finding tenant/company with ID: ${tenantId}`)

      // Find the company (tenant) to be deleted
      const companyResult = await client.query(`
        SELECT id, name, subscription_plan, subscription_status, created_at
        FROM companies 
        WHERE id = $1
      `, [tenantId])

      if (companyResult.rows.length === 0) {
        await client.query('ROLLBACK')
        client.release()
        return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
      }

      const company = companyResult.rows[0]
      console.log(`Found company: ${company.name}`)

      // Count users before deletion for audit log
      const userCountResult = await client.query(`
        SELECT COUNT(*) as count 
        FROM users 
        WHERE company_id = $1
      `, [tenantId])
      const userCount = parseInt(userCountResult.rows[0].count) || 0

      // Count jobs before deletion for audit log
      const jobCountResult = await client.query(`
        SELECT COUNT(*) as count 
        FROM jobs 
        WHERE company_id = $1
      `, [tenantId])
      const jobCount = parseInt(jobCountResult.rows[0].count) || 0

      console.log(`Deleting ${userCount} users and ${jobCount} jobs for tenant: ${company.name}`)

      // Delete in proper order to respect foreign key constraints
      
      // 1. Delete employee profiles first
      await client.query('DELETE FROM employee_profiles WHERE tenant_id = $1', [tenantId])
      
      // 2. Delete jobs and related data
      await client.query('DELETE FROM job_applications WHERE job_id IN (SELECT id FROM jobs WHERE company_id = $1)', [tenantId])
      await client.query('DELETE FROM jobs WHERE company_id = $1', [tenantId])
      
      // 3. Delete candidates associated with this tenant
      await client.query('DELETE FROM candidates WHERE tenant_id = $1', [tenantId])
      
      // 4. Delete messages and conversations
      await client.query('DELETE FROM messages WHERE tenant_id = $1', [tenantId])
      await client.query('DELETE FROM conversations WHERE tenant_id = $1', [tenantId])
      
      // 5. Delete users from this company/tenant
      await client.query('DELETE FROM users WHERE company_id = $1', [tenantId])
      
      // 6. Finally delete the company itself
      await client.query('DELETE FROM companies WHERE id = $1', [tenantId])

      // Log the deletion action in audit_logs table (if it exists)
      try {
        await client.query(`
          INSERT INTO audit_logs (
            id, timestamp, action, by_user, user_name, tenant_id, 
            company_name, details, ip_address, user_agent, severity
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        `, [
          `log_${Date.now()}`,
          new Date().toISOString(),
          'tenant_deleted',
          user.id,
          user.name || 'Super Admin',
          tenantId,
          company.name,
          JSON.stringify({
            description: `Tenant deleted: ${company.name}`,
            deletedData: {
              tenantId,
              companyId: tenantId,
              usersRemoved: userCount,
              jobsRemoved: jobCount
            }
          }),
          request.ip || '127.0.0.1',
          request.headers.get('user-agent') || 'Super Admin Panel',
          'high'
        ])
      } catch (auditError) {
        console.warn('Failed to log audit entry:', auditError)
        // Continue with deletion even if audit logging fails
      }

      await client.query('COMMIT')
      client.release()

      console.log(`Successfully deleted tenant: ${company.name} (${tenantId})`)

      return NextResponse.json({
        success: true,
        message: "Tenant deleted successfully",
        deletedTenant: {
          id: tenantId,
          name: company.name,
          usersRemoved: userCount,
          jobsRemoved: jobCount
        }
      })

    } catch (error) {
      await client.query('ROLLBACK')
      client.release()
      throw error
    }

  } catch (error) {
    console.error("Failed to delete tenant:", error)
    const dbError = error as any
    
    if (dbError.code === '23503') {
      return NextResponse.json({ 
        error: "Cannot delete tenant due to foreign key constraints",
        details: "Please ensure all related data is properly handled"
      }, { status: 400 })
    }
    
    return NextResponse.json({ 
      error: "Internal server error",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}
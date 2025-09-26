import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { withSecurityLogging } from "@/lib/api-logging-middleware"

async function handleGet(request: NextRequest) {
  try {
    // CRITICAL SECURITY: Only admin and super_admin can access comprehensive logs
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (user.role !== "super_admin" && user.role !== "admin") {
      return NextResponse.json({
        error: "Forbidden - Admin access required"
    }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)

    // Pagination
    const page = parseInt(searchParams.get("page") || "1")
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100) // Max 100 per page
    const offset = (page - 1) * limit

    // Filters
    const search = searchParams.get("search")
    const action = searchParams.get("action")
    const severity = searchParams.get("severity")
    const tenant = searchParams.get("tenant")
    const httpMethod = searchParams.get("httpMethod")
    const responseStatus = searchParams.get("responseStatus")
    const userId = searchParams.get("userId")
    const sessionId = searchParams.get("sessionId")
    const source = searchParams.get("source")
    const from = searchParams.get("from")
    const to = searchParams.get("to")

    // Date range (default to last 24 hours if not specified)
    const defaultFrom = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const fromDate = from || defaultFrom
    const toDate = to || new Date().toISOString()

    let whereClause = "WHERE timestamp >= $1 AND timestamp <= $2"
    const queryParams: any[] = [fromDate, toDate]
    let paramIndex = 3

    // Apply tenant filtering for regular admins
    if (user.role === "admin" && user.tenantId) {
      whereClause += ` AND (tenant_id = $${paramIndex} OR tenant_id IS NULL)`
      queryParams.push(user.tenantId)
      paramIndex++
    }

    // Search filter
    if (search) {
      whereClause += ` AND (
        details::text ILIKE $${paramIndex} OR
        user_name ILIKE $${paramIndex} OR
        company_name ILIKE $${paramIndex} OR
        endpoint ILIKE $${paramIndex} OR
        action ILIKE $${paramIndex}
      )`
      queryParams.push(`%${search}%`)
      paramIndex++
    }

    // Action filter
    if (action && action !== "all") {
      whereClause += ` AND action = $${paramIndex}`
      queryParams.push(action)
      paramIndex++
    }

    // Severity filter
    if (severity && severity !== "all") {
      whereClause += ` AND severity = $${paramIndex}`
      queryParams.push(severity)
      paramIndex++
    }

    // Tenant filter (for super admin)
    if (tenant && tenant !== "all" && user.role === "super_admin") {
      whereClause += ` AND tenant_id = $${paramIndex}`
      queryParams.push(tenant)
      paramIndex++
    }

    // HTTP method filter
    if (httpMethod && httpMethod !== "all") {
      whereClause += ` AND http_method = $${paramIndex}`
      queryParams.push(httpMethod)
      paramIndex++
    }

    // Response status filter
    if (responseStatus && responseStatus !== "all") {
      if (responseStatus === "2xx") {
        whereClause += ` AND response_status BETWEEN 200 AND 299`
      } else if (responseStatus === "4xx") {
        whereClause += ` AND response_status BETWEEN 400 AND 499`
      } else if (responseStatus === "5xx") {
        whereClause += ` AND response_status BETWEEN 500 AND 599`
      } else {
        whereClause += ` AND response_status = $${paramIndex}`
        queryParams.push(parseInt(responseStatus))
        paramIndex++
      }
    }

    // User ID filter
    if (userId && userId !== "all") {
      whereClause += ` AND by_user = $${paramIndex}`
      queryParams.push(userId)
      paramIndex++
    }

    // Session ID filter
    if (sessionId) {
      whereClause += ` AND session_id = $${paramIndex}`
      queryParams.push(sessionId)
      paramIndex++
    }

    // Source filter
    if (source && source !== "all") {
      whereClause += ` AND source = $${paramIndex}`
      queryParams.push(source)
      paramIndex++
    }

    // Get total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM audit_logs
      ${whereClause}
    `
    const countResult = await executeQuery(countQuery, queryParams)
    const total = parseInt(countResult.rows[0].total)

    // Get logs with all enhanced fields
    const logsQuery = `
      SELECT
        id, timestamp, action, by_user as "byUser", user_name as "userName",
        tenant_id as "tenantId", company_name as "companyName", details,
        ip_address as "ipAddress", user_agent as "userAgent", severity,
        created_at as "createdAt",
        -- Enhanced fields
        http_method as "httpMethod", endpoint, request_body as "requestBody",
        response_status as "responseStatus", response_body as "responseBody",
        duration_ms as "durationMs", error_details as "errorDetails",
        session_id as "sessionId", source, geo_country as "geoCountry",
        geo_city as "geoCity", device_type as "deviceType", browser, os,
        referrer, api_version as "apiVersion", transaction_id as "transactionId",
        tags
      FROM audit_logs
      ${whereClause}
      ORDER BY timestamp DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `

    queryParams.push(limit, offset)
    const logsResult = await executeQuery(logsQuery, queryParams)

    // Process logs to parse JSON fields safely
    const logs = logsResult.rows.map(log => ({
      ...log,
      details: typeof log.details === 'string' ? JSON.parse(log.details) : log.details,
      requestBody: log.requestBody ?
        (typeof log.requestBody === 'string' ? JSON.parse(log.requestBody) : log.requestBody) : null,
      responseBody: log.responseBody ?
        (typeof log.responseBody === 'string' ? JSON.parse(log.responseBody) : log.responseBody) : null,
      errorDetails: log.errorDetails ?
        (typeof log.errorDetails === 'string' ? JSON.parse(log.errorDetails) : log.errorDetails) : null,
      tags: log.tags || []
    }))

    // Get filter options for UI
    const filterOptionsQuery = `
      SELECT
        ARRAY_AGG(DISTINCT action) FILTER (WHERE action IS NOT NULL) as actions,
        ARRAY_AGG(DISTINCT severity) FILTER (WHERE severity IS NOT NULL) as severities,
        ARRAY_AGG(DISTINCT http_method) FILTER (WHERE http_method IS NOT NULL) as http_methods,
        ARRAY_AGG(DISTINCT source) FILTER (WHERE source IS NOT NULL) as sources,
        ARRAY_AGG(DISTINCT by_user) FILTER (WHERE by_user IS NOT NULL AND by_user != 'anonymous') as users
      FROM audit_logs
      WHERE timestamp >= NOW() - INTERVAL '7 days'
    `
    const filterResult = await executeQuery(filterOptionsQuery)
    const filterOptions = filterResult.rows[0]

    return NextResponse.json({
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1
      },
      filterOptions: {
        actions: filterOptions.actions || [],
        severities: filterOptions.severities || [],
        httpMethods: filterOptions.http_methods || [],
        sources: filterOptions.sources || [],
        users: filterOptions.users || []
      },
      dateRange: {
        from: fromDate,
        to: toDate
      },
    })

  } catch (error) {
    console.error("Failed to fetch enhanced audit logs:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// Export wrapped handler
export const GET = withSecurityLogging(handleGet, "admin_logs_access")
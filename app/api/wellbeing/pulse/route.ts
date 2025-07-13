import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get pulse responses for current user
    const responsesResult = await executeQuery(`
      SELECT 
        id, employee_id as "employeeId", tenant_id as "tenantId",
        week, mood, stress, workload, satisfaction, burnout_risk as "burnoutRisk",
        comments, submitted_at as "submittedAt"
      FROM pulse_responses 
      WHERE employee_id = $1 
      ORDER BY submitted_at DESC
    `, [user.id])

    // Get pulse alerts for current user
    const alertsResult = await executeQuery(`
      SELECT 
        id, employee_id as "employeeId", tenant_id as "tenantId",
        type, severity, message, resolved, resolved_at as "resolvedAt",
        created_at as "createdAt"
      FROM pulse_alerts 
      WHERE employee_id = $1 AND resolved = false
      ORDER BY created_at DESC
    `, [user.id])

    return NextResponse.json({
      responses: responsesResult.rows,
      alerts: alertsResult.rows,
    })
  } catch (error) {
    console.error("Pulse data fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { mood, stress, workload, satisfaction, comments } = await request.json()
    
    // Calculate burnout risk
    const riskScore = 5 - mood + stress + workload + (5 - satisfaction)
    let burnoutRisk = "low"
    if (riskScore >= 12) burnoutRisk = "high"
    else if (riskScore >= 8) burnoutRisk = "medium"

    const responseId = `pulse-${Date.now()}`
    const currentTimestamp = new Date().toISOString()
    const currentWeek = new Date().toISOString().split("T")[0]

    await executeQuery('BEGIN')

    try {
      // Insert pulse response
      const result = await executeQuery(`
        INSERT INTO pulse_responses (
          id, employee_id, tenant_id, week, mood, stress, workload,
          satisfaction, burnout_risk, comments, submitted_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING 
          id, employee_id as "employeeId", tenant_id as "tenantId",
          week, mood, stress, workload, satisfaction, burnout_risk as "burnoutRisk",
          comments, submitted_at as "submittedAt"
      `, [
        responseId, user.id, user.tenantId, currentWeek, mood, stress,
        workload, satisfaction, burnoutRisk, comments, currentTimestamp
      ])

      // Create alert if high burnout risk
      if (burnoutRisk === "high") {
        const alertId = `alert-${Date.now()}`
        await executeQuery(`
          INSERT INTO pulse_alerts (
            id, employee_id, tenant_id, type, severity, message, resolved, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [
          alertId, user.id, user.tenantId, "burnout_risk", "high",
          "Employee showing signs of burnout - immediate attention required",
          false, currentTimestamp
        ])
      }

      await executeQuery('COMMIT')
      return NextResponse.json(result.rows[0], { status: 201 })
    } catch (error) {
      await executeQuery('ROLLBACK')
      throw error
    }
  } catch (error) {
    console.error("Pulse submission error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const emailData = await request.json()
    const emailId = `email-${Date.now()}`

    const result = await executeQuery(`
      INSERT INTO email_outbox (
        id, to_email, from_email, subject, body, type, status,
        tenant_id, scheduled_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id, status
    `, [
      emailId,
      emailData.to,
      user.email,
      emailData.subject,
      emailData.body,
      emailData.type || "general",
      "queued",
      user.tenantId,
      emailData.scheduledAt || null,
      new Date().toISOString()
    ])

    // Simulate email sending
    console.log("📧 Email queued for sending:", result.rows[0])

    return NextResponse.json({ 
      success: true, 
      emailId: result.rows[0].id 
    })
  } catch (error) {
    console.error("Email sending error:", error)
    return NextResponse.json({ error: "Failed to send email" }, { status: 500 })
  }
}
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await executeQuery(`
      SELECT 
        id, user_id as "userId", tenant_id as "tenantId", type, title,
        message, read, metadata, created_at as "createdAt"
      FROM notifications 
      WHERE user_id = $1 
      ORDER BY created_at DESC 
      LIMIT 50
    `, [user.id])

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Notifications fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { userId, type, title, message, metadata } = await request.json()
    const notificationId = `notif-${Date.now()}`

    const result = await executeQuery(`
      INSERT INTO notifications (
        id, user_id, tenant_id, type, title, message, read, metadata, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING 
        id, user_id as "userId", tenant_id as "tenantId", type, title,
        message, read, metadata, created_at as "createdAt"
    `, [
      notificationId, userId, user.tenantId, type, title, message,
      false, JSON.stringify(metadata || {}), new Date().toISOString()
    ])

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Notification creation error:", error)
    return NextResponse.json({ error: "Failed to create notification" }, { status: 500 })
  }
}
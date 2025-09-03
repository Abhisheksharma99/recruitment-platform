import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: { actionId: string } }
) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { actionId } = params

    // Validate that the action belongs to the user
    const checkQuery = `
      SELECT id FROM next_best_actions 
      WHERE id = $1 AND user_id = $2 AND dismissed = FALSE
    `
    const checkResult = await executeQuery(checkQuery, [actionId, user.id])

    if (checkResult.rows.length === 0) {
      return NextResponse.json({ error: "Action not found" }, { status: 404 })
    }

    // Dismiss the action
    const updateQuery = `
      UPDATE next_best_actions 
      SET 
        dismissed = TRUE,
        dismissed_at = NOW(),
        updated_at = NOW()
      WHERE id = $1
      RETURNING 
        id,
        dismissed,
        dismissed_at as "dismissedAt",
        updated_at as "updatedAt"
    `

    const result = await executeQuery(updateQuery, [actionId])
    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Dismiss action error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
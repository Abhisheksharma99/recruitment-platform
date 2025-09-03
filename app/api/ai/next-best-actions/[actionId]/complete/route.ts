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
      SELECT id FROM ai_next_best_actions 
      WHERE id = $1 AND user_id = $2
    `
    const checkResult = await executeQuery(checkQuery, [actionId, user.id])

    if (checkResult.rows.length === 0) {
      return NextResponse.json({ error: "Action not found" }, { status: 404 })
    }

    // Complete the action
    const updateQuery = `
      UPDATE ai_next_best_actions 
      SET 
        completed = TRUE,
        completed_at = NOW()
      WHERE id = $1
      RETURNING 
        id,
        completed,
        completed_at as "completedAt"
    `

    const result = await executeQuery(updateQuery, [actionId])
    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Complete action error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
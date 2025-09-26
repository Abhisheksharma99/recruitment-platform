import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { performManualRotation, getRotationStats, getLogCountsByDate } from "@/lib/log-rotation"
import { withSecurityLogging } from "@/lib/api-logging-middleware"

// GET - Get rotation status and statistics
async function handleGet(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const stats = getRotationStats()
    const logCounts = await getLogCountsByDate(30)

    return NextResponse.json({
      stats,
      logCounts,
      message: "Rotation statistics retrieved successfully"
    })

  } catch (error) {
    console.error("Failed to get rotation stats:", error)
    return NextResponse.json(
      { error: "Failed to get rotation stats" },
      { status: 500 }
    )
  }
}

// POST - Trigger manual log rotation
async function handlePost(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const {
      retentionDays = 7,
      dryRun = false,
      archiveBeforeDeletion = true
    } = body

    // Validate parameters
    if (retentionDays < 1 || retentionDays > 365) {
      return NextResponse.json({
        error: "Retention days must be between 1 and 365"
      }, { status: 400 })
    }

    console.log(`Manual log rotation triggered by ${user.name} (${user.email})`)

    const result = await performManualRotation({
      retentionDays,
      dryRun,
      archiveBeforeDeletion
    })

    if (result.success) {
      return NextResponse.json({
        message: dryRun ? "Dry run completed successfully" : "Log rotation completed successfully",
        ...result
      })
    } else {
      return NextResponse.json({
        success: false,
        error: result.error || "Rotation failed"
      }, { status: 500 })
    }
  } catch (error) {
    console.error("Failed to trigger manual rotation:", error)
    return NextResponse.json({
      error: "Failed to trigger manual rotation"
    }, { status: 500 })
  }
}

// Export wrapped handlers
export const GET = withSecurityLogging(handleGet, "log_rotation_status_check")
export const POST = withSecurityLogging(handlePost, "manual_log_rotation_trigger")
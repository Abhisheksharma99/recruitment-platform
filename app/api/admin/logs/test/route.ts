import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { withApiLogging, withUserActionLogging, withSecurityLogging } from "@/lib/api-logging-middleware"

// Test endpoint for the enhanced logging system
async function handleGet(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Simulate some processing time
    await new Promise(resolve => setTimeout(resolve, 100))

    return NextResponse.json({
      message: "Test endpoint accessed successfully",
      timestamp: new Date().toISOString(),
      user: {
        id: user.id,
        name: user.name,
        role: user.role
      },
      testData: {
        randomNumber: Math.floor(Math.random() * 1000),
        processingTime: "100ms"
      }
    })

  } catch (error) {
    console.error("Test endpoint error:", error)
    return NextResponse.json({
      error: "Test endpoint failed"
    }, { status: 500 })
  }
}

async function handlePost(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()

    // Simulate some processing
    await new Promise(resolve => setTimeout(resolve, 200))

    return NextResponse.json({
      message: "Test data processed successfully",
      receivedData: body,
      processedAt: new Date().toISOString()
    })

  } catch (error) {
    console.error("Test endpoint POST error:", error)
    return NextResponse.json({
      error: "Test endpoint POST failed"
    }, { status: 500 })
  }
}

async function handleDelete(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // This is a security-sensitive operation
    return NextResponse.json({
      message: "Test deletion completed",
      deletedAt: new Date().toISOString()
    })

  } catch (error) {
    console.error("Test endpoint DELETE error:", error)
    return NextResponse.json({
      error: "Test deletion failed"
    }, { status: 500 })
  }
}

// Export handlers with different logging configurations
export const GET = withApiLogging(handleGet, {
  customAction: "test_endpoint_access",
  tags: ["test", "admin"],
  logResponseBody: true
})

export const POST = withUserActionLogging(handlePost, "test_data_submission", {
  tags: ["test", "user-action"]
})

export const DELETE = withSecurityLogging(handleDelete, "test_security_deletion", {
  tags: ["test", "security", "deletion"]
})

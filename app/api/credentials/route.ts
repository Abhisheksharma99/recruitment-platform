import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile } from "@/lib/json-db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const badgesData = await readJsonFile("data/badges.json")

    // Filter credentials for current user/tenant
    const userCredentials =
      badgesData.credentials?.filter((c: any) => c.employeeId === user.id || c.tenantId === user.tenantId) || []

    return NextResponse.json(userCredentials)
  } catch (error) {
    console.error("Credentials fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

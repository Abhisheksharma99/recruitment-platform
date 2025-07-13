import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile } from "@/lib/json-db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantData = await readJsonFile(`data/tenants/${user.tenantId}.json`)
    return NextResponse.json(tenantData.onboardingWorkflows || [])
  } catch (error) {
    console.error("Onboarding workflows fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

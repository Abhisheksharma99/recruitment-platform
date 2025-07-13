import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile } from "@/lib/json-db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const aiData = await readJsonFile("data/ai-insights.json")
    return NextResponse.json(aiData.cultureFitScoring || [])
  } catch (error) {
    console.error("Culture fit scores fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

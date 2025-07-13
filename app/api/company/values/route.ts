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

    // Convert company values to the expected format
    const values = tenantData.settings.companyValues.map((value: string, index: number) => ({
      name: value,
      description: `Core company value: ${value}`,
      weight: Math.floor(100 / tenantData.settings.companyValues.length),
    }))

    return NextResponse.json(values)
  } catch (error) {
    console.error("Company values fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

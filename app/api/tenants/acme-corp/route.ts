import { NextResponse } from "next/server"
import { readJsonFile } from "@/lib/json-db"

export async function GET() {
  try {
    const tenantData = await readJsonFile("data/tenants/acme-corp.json")
    return NextResponse.json(tenantData)
  } catch (error) {
    console.error("Failed to load tenant:", error)
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
  }
}

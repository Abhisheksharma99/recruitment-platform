import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile } from "@/lib/json-db"

export async function GET(request: NextRequest, { params }: { params: { tenantId: string } }) {
  try {
    const tenantData = await readJsonFile(`data/tenants/${params.tenantId}.json`)
    return NextResponse.json(tenantData)
  } catch (error) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
  }
}

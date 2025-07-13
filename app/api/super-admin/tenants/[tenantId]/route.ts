import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile, writeJsonFile } from "@/lib/json-db"

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenantId = params.id

    // Read current data
    const [tenantsData, usersData, companiesData] = await Promise.all([
      readJsonFile("data/tenants.json"),
      readJsonFile("data/users.json"),
      readJsonFile("data/companies.json"),
    ])

    // Find tenant
    const tenantIndex = tenantsData.tenants.findIndex((t: any) => t.id === tenantId)
    if (tenantIndex === -1) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    const tenant = tenantsData.tenants[tenantIndex]
    const companyName = tenant.companyName
    const companyId = tenant.companyId

    // Remove tenant
    tenantsData.tenants.splice(tenantIndex, 1)

    // Remove associated users
    usersData.users = usersData.users.filter((u: any) => u.tenantId !== tenantId)

    // Remove associated company
    companiesData.companies = companiesData.companies.filter((c: any) => c.id !== companyId)

    // Save updates
    await Promise.all([
      writeJsonFile("data/tenants.json", tenantsData),
      writeJsonFile("data/users.json", usersData),
      writeJsonFile("data/companies.json", companiesData),
    ])

    // Log the action
    const auditData = await readJsonFile("data/audit_logs.json")
    auditData.logs.unshift({
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString(),
      action: "tenant_deleted",
      byUser: "super_admin_001",
      userName: "Platform Administrator",
      tenantId,
      companyName,
      details: {
        description: `Tenant deleted: ${companyName}`,
        deletedData: {
          tenantId,
          companyId,
          usersRemoved: tenant.admins.length + tenant.recruiters.length,
        },
      },
      ipAddress: "10.0.0.1",
      userAgent: "Super Admin Panel",
      severity: "high",
    })
    await writeJsonFile("data/audit_logs.json", auditData)

    return NextResponse.json({
      success: true,
      message: "Tenant deleted successfully",
    })
  } catch (error) {
    console.error("Failed to delete tenant:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
import { AdminCompaniesPage } from "@/components/admin/admin-companies-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function AdminCompaniesPageRoute() {
  return (
    <DashboardLayout>
      <AdminCompaniesPage />
    </DashboardLayout>
  )
}

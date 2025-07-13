import { AdminApplicationsPage } from "@/components/admin/admin-applications-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function AdminApplicationsPageRoute() {
  return (
    <DashboardLayout>
      <AdminApplicationsPage />
    </DashboardLayout>
  )
}

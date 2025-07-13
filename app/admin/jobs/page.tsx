import { AdminJobsPage } from "@/components/admin/admin-jobs-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function AdminJobsPageRoute() {
  return (
    <DashboardLayout>
      <AdminJobsPage />
    </DashboardLayout>
  )
}

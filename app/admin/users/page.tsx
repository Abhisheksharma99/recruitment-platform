import { AdminUsersPage } from "@/components/admin/admin-users-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function AdminUsersPageRoute() {
  return (
    <DashboardLayout>
      <AdminUsersPage />
    </DashboardLayout>
  )
}

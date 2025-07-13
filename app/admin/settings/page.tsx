import { AdminSettingsPage } from "@/components/admin/admin-settings-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function AdminSettingsPageRoute() {
  return (
    <DashboardLayout>
      <AdminSettingsPage />
    </DashboardLayout>
  )
}

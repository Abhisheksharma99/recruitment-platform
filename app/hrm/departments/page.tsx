import DepartmentsPage from '@/components/hrm/departments-page'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'

export default function DepartmentsPageRoute() {
  return (
    <DashboardLayout>
      <DepartmentsPage />
    </DashboardLayout>
  )
}
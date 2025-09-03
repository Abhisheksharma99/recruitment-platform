import EmployeeManagementPage from '@/components/hrm/employee-management-page'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'

export default function EmployeesPage() {
  return (
    <DashboardLayout>
      <EmployeeManagementPage />
    </DashboardLayout>
  )
}
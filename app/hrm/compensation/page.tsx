import { CompensationManagement } from '@/components/hrm/compensation-management'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'

export default function CompensationPage() {
  return (
    <DashboardLayout>
      <CompensationManagement />
    </DashboardLayout>
  )
}
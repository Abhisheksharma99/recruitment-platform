import { PayrollDashboard } from '@/components/hrm/payroll-dashboard'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'

export default function PayrollPage() {
  return (
    <DashboardLayout>
      <PayrollDashboard />
    </DashboardLayout>
  )
}
import AttendancePage from '@/components/hrm/attendance-page'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'

export default function AttendancePageRoute() {
  return (
    <DashboardLayout>
      <AttendancePage />
    </DashboardLayout>
  )
}
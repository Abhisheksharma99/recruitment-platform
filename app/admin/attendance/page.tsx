import AttendancePage from '@/components/hrm/attendance-page'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'

export default function AdminAttendancePageRoute() {
  return (
    <DashboardLayout>
      <AttendancePage />
    </DashboardLayout>
  )
}
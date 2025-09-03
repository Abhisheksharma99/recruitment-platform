import TimesheetPage from '@/components/hrm/timesheet-page'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'

export default function AdminTimesheetsPageRoute() {
  return (
    <DashboardLayout>
      <TimesheetPage />
    </DashboardLayout>
  )
}
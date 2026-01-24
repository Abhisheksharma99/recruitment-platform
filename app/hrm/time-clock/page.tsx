import { TimeClockWidget } from '@/components/hrm/time-clock-widget'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'

export default function TimeClockPage() {
  return (
    <DashboardLayout>
      <div className="container mx-auto p-6 space-y-6">
        <div className="text-center">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Time Clock</h1>
          <p className="text-muted-foreground">
            Clock in, clock out, and manage your work time
          </p>
        </div>

        <div className="flex justify-center">
          <TimeClockWidget />
        </div>
      </div>
    </DashboardLayout>
  )
}
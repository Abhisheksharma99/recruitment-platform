import { Suspense } from "react"
import { SmartSchedulerPage as SmartSchedulerPageComponent } from "@/components/scheduling/smart-scheduler-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function SmartSchedulerPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <SmartSchedulerPageComponent />
      </Suspense>
    </DashboardLayout>
  )
}

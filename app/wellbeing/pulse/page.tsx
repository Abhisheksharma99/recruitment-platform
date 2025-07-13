import { Suspense } from "react"
import { WellbeingPulsePage } from "@/components/wellbeing/wellbeing-pulse-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function PulsePage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <WellbeingPulsePage />
      </Suspense>
    </DashboardLayout>
  )
}

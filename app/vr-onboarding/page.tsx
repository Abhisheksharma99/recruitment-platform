import { Suspense } from "react"
import { VROnboardingPage } from "@/components/vr/vr-onboarding-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function VROnboardingRoute() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <VROnboardingPage />
      </Suspense>
    </DashboardLayout>
  )
}

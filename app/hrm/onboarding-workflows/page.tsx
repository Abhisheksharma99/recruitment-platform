import { Suspense } from "react"
import { OnboardingWorkflowsPage } from "@/components/hrm/onboarding-workflows-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function HRMOnboardingWorkflowsPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <OnboardingWorkflowsPage />
      </Suspense>
    </DashboardLayout>
  )
}

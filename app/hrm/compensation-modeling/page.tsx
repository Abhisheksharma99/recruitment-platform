import { Suspense } from "react"
import { CompensationModelingPage } from "@/components/hrm/compensation-modeling-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function HRMCompensationModelingPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <CompensationModelingPage />
      </Suspense>
    </DashboardLayout>
  )
}

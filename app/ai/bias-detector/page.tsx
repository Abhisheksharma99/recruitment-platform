import { Suspense } from "react"
import { BiasDetectorPage } from "@/components/ai/bias-detector-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function AIBiasDetectorPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <BiasDetectorPage />
      </Suspense>
    </DashboardLayout>
  )
}

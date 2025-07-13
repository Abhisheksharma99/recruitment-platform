import { Suspense } from "react"
import { CultureFitScoringPage } from "@/components/ai/culture-fit-scoring-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function AICultureFitScoringPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <CultureFitScoringPage />
      </Suspense>
    </DashboardLayout>
  )
}

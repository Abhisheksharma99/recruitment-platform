import { Suspense } from "react"
import { JobDescriptionGeneratorPage } from "@/components/ai/job-description-generator-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function AIJobDescriptionGeneratorPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <JobDescriptionGeneratorPage />
      </Suspense>
    </DashboardLayout>
  )
}
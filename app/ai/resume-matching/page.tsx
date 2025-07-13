import { Suspense } from "react"
import { ResumeMatchingPage } from "@/components/ai/resume-matching-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function AIResumeMatchingPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <ResumeMatchingPage />
      </Suspense>
    </DashboardLayout>
  )
}

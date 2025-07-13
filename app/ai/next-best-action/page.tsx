import { Suspense } from "react"
import { NextBestActionPage } from "@/components/ai/next-best-action-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function AINextBestActionPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <NextBestActionPage />
      </Suspense>
    </DashboardLayout>
  )
}

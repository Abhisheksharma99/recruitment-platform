import { Suspense } from "react"
import { OrgChartBuilderPage } from "@/components/ai/org-chart-builder-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function AIOrgChartBuilderPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <OrgChartBuilderPage />
      </Suspense>
    </DashboardLayout>
  )
}

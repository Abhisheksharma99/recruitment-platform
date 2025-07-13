import { Suspense } from "react"
import { SkillGapAnalysisPage } from "@/components/hrm/skill-gap-analysis-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function HRMSkillGapAnalysisPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <SkillGapAnalysisPage />
      </Suspense>
    </DashboardLayout>
  )
}

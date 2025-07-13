import { Suspense } from "react"
import { SentimentAnalysisPage } from "@/components/ai/sentiment-analysis-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function AISentimentAnalysisPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <SentimentAnalysisPage />
      </Suspense>
    </DashboardLayout>
  )
}

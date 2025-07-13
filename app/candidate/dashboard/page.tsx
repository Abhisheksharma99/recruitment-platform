import { CandidateDashboardPage } from "@/components/candidate/candidate-dashboard-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function CandidateDashboardPageRoute() {
  return (
    <DashboardLayout>
      <CandidateDashboardPage />
    </DashboardLayout>
  )
}

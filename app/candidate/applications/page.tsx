import { CandidateApplicationsPage } from "@/components/candidate/candidate-applications-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function CandidateApplicationsPageRoute() {
  return (
    <DashboardLayout>
      <CandidateApplicationsPage />
    </DashboardLayout>
  )
}

import { CandidateJobsPage } from "@/components/candidate/candidate-jobs-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function CandidateJobsPageRoute() {
  return (
    <DashboardLayout>
      <CandidateJobsPage />
    </DashboardLayout>
  )
}

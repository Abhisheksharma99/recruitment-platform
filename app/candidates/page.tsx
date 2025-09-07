import { RecruiterCandidatesPage } from "@/components/recruiter/recruiter-candidates-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function CandidatesPageRoute() {
  return (
    <DashboardLayout>
      <RecruiterCandidatesPage />
    </DashboardLayout>
  )
}
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { RecruiterCandidatesPage } from "@/components/recruiter/recruiter-candidates-page"

export default function AdminUsersPageRoute() {
  return (
    <DashboardLayout>
      <RecruiterCandidatesPage />
    </DashboardLayout>
  )
}

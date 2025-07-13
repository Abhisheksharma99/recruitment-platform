import { RecruiterJobsPage } from "@/components/recruiter/recruiter-jobs-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function RecruiterJobsPageRoute() {
  return (
    <DashboardLayout>
      <RecruiterJobsPage />
    </DashboardLayout>
  )
}

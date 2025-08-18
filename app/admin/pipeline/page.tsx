import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { RecruiterPipelinePage } from "@/components/recruiter/recruiter-pipeline-page"

export default function AdminUsersPageRoute() {
  return (
    <DashboardLayout>
      <RecruiterPipelinePage />
    </DashboardLayout>
  )
}

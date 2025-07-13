import { RecruiterApplicationsPage } from "@/components/recruiter/recruiter-applications-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function RecruiterApplicationsPageRoute() {
  return (
    <DashboardLayout>
      <RecruiterApplicationsPage />
    </DashboardLayout>
  )
}

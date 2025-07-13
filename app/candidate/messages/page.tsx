import { CandidateMessagesPage } from "@/components/candidate/candidate-messages-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function CandidateMessagesPageRoute() {
  return (
    <DashboardLayout>
      <CandidateMessagesPage />
    </DashboardLayout>
  )
}

import { CandidateProfilePage } from "@/components/candidate/candidate-profile-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"

export default function CandidateProfilePageRoute() {
  return (
    <DashboardLayout>
      <CandidateProfilePage />
    </DashboardLayout>
  )
}

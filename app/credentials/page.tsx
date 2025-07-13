import { Suspense } from "react"
import { CredentialVaultPage as CredentialVaultPageComponent } from "@/components/credentials/credential-vault-page"
import { DashboardLayout } from "@/components/layouts/dashboard-layout"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function CredentialVaultPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<LoadingSpinner />}>
        <CredentialVaultPageComponent />
      </Suspense>
    </DashboardLayout>
  )
}

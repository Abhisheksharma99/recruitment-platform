import { DashboardLayout } from '@/components/layouts/dashboard-layout'
import { LeadsSubNav } from '@/components/leads/leads-subnav'

export default function LeadsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <DashboardLayout>
      <LeadsSubNav />
      {children}
    </DashboardLayout>
  )
}

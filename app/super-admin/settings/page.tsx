import { SuperAdminProfileSettings } from '@/components/super-admin/super-admin-profile-settings'

export const metadata = {
  title: 'Settings - Super Admin | NCHRecruitPro',
  description: 'Manage your super admin account settings',
}

export default function SuperAdminSettingsPage() {
  return (
    <div className="container mx-auto py-6 px-4">
      <SuperAdminProfileSettings />
    </div>
  )
}

import { SuperAdminNavbar } from "@/components/super-admin/super-admin-navbar"
import { ReactNode } from "react"

interface SuperAdminLayoutProps {
    children: ReactNode
}

export default function SuperAdminLayout({ children }: SuperAdminLayoutProps) {
    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
            <SuperAdminNavbar userName="Super Admin" />
            {children}
        </div>
    )
}
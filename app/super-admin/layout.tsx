"use client"

import { SuperAdminNavbar } from "@/components/super-admin/super-admin-navbar"
import { ReactNode } from "react"
import { usePathname } from "next/navigation"

interface SuperAdminLayoutProps {
    children: ReactNode
}

export default function SuperAdminLayout({ children }: SuperAdminLayoutProps) {
    const pathname = usePathname()
    const isLoginPage = pathname === '/super-admin/login'
    
    if (isLoginPage) {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
                {children}
            </div>
        )
    }
    
    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
            <SuperAdminNavbar userName="Super Admin" />
            {children}
        </div>
    )
}
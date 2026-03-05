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
 <div className="min-h-screen bg-muted">
                {children}
            </div>
        )
    }
    
    return (
 <div className="min-h-screen bg-muted">
            <SuperAdminNavbar userName="Super Admin" />
            {children}
        </div>
    )
}
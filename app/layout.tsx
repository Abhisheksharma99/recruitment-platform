import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TenantProvider } from "@/components/providers/tenant-provider"
import { AuthProvider } from "@/components/providers/auth-provider"
import { SubscriptionProvider } from "@/components/providers/subscription-provider"
import { QueryProvider } from "@/components/providers/query-provider"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "NCHRecruitPro - AI-Powered Recruitment Platform",
  description: "Advanced recruitment and talent management platform with AI-driven insights, modern interface, and comprehensive hiring solutions"
}


export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <QueryProvider>
            <TenantProvider>
              <AuthProvider>
                <SubscriptionProvider>
                  {children}
                  <Toaster />
                </SubscriptionProvider>
              </AuthProvider>
            </TenantProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}

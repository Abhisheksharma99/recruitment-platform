import type React from "react"
import type { Metadata, Viewport } from "next"
import { Outfit } from "next/font/google"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TenantProvider } from "@/components/providers/tenant-provider"
import { AuthProvider } from "@/components/providers/auth-provider"
import { SubscriptionProvider } from "@/components/providers/subscription-provider"
import { QueryProvider } from "@/components/providers/query-provider"
import { TokenProvider } from "@/components/tokens/token-provider"
import { DiscoveryProgressWidget } from "@/components/leads/discovery-progress-widget"
import { InstallPrompt } from "@/components/pwa/install-prompt"

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
})

export const viewport: Viewport = {
  themeColor: "#0891B2",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
}

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://forgecadneo.com'),
  title: "NCHRecruitPro — AI-Powered Recruitment & HRM Platform",
  description: "Next-generation AI-powered Applicant Tracking System (ATS) and Human Resource Management (HRM) platform. Streamline hiring with resume matching, smart scheduling, payroll management, and performance tracking.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "NCHRecruitPro",
    startupImage: [
      {
        url: "/icons/icon-512x512.png",
        media: "(device-width: 768px) and (device-height: 1024px)",
      },
    ],
  },
  icons: {
    icon: [
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon-32x32.png',
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    other: [
      {
        rel: 'mask-icon',
        url: '/icons/icon-512x512.png',
      },
    ],
  },
  keywords: [
    "ATS software",
    "applicant tracking system",
    "HRM software",
    "human resource management",
    "AI recruitment",
    "resume matching",
    "hiring software",
    "talent management",
    "payroll management",
    "recruitment platform",
    "job board software",
    "candidate management",
    "interview scheduling",
    "performance management",
    "employee management",
    "HR analytics",
    "recruitment automation",
    "AI hiring",
    "workforce management",
    "talent acquisition"
  ].join(", "),
  authors: [{ name: "NCHRecruitPro Team" }],
  creator: "NCHRecruitPro",
  publisher: "NCHRecruitPro",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://forgecadneo.com',
    title: 'NCHRecruitPro — AI-Powered Recruitment & HRM Platform',
    description: 'Next-generation AI-powered Applicant Tracking System (ATS) and Human Resource Management (HRM) platform. Streamline hiring with resume matching, smart scheduling, payroll management, and performance tracking.',
    siteName: 'NCHRecruitPro',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'NCHRecruitPro — AI-Powered Recruitment Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NCHRecruitPro — AI-Powered ATS & HRM Software',
    description: 'Next-generation AI-powered recruitment platform with ATS and HRM features. Free trial available.',
    images: ['/twitter-image.jpg'],
    creator: '@forgecadneo',
  },
  category: 'Business Software',
  classification: 'HR Technology',
  alternates: {
    canonical: 'https://forgecadneo.com',
  },
}


export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
 <html lang="en" suppressHydrationWarning className={outfit.variable}>
 <body className={`${outfit.className} min-h-screen`}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <QueryProvider>
            <TenantProvider>
              <AuthProvider>
                <SubscriptionProvider>
                  <TokenProvider>
                    {children}
                    <DiscoveryProgressWidget />
                    <InstallPrompt />
                    <Toaster
                      position="bottom-right"
                      toastOptions={{
 className: "font-sans",
                      }}
                    />
                  </TokenProvider>
                </SubscriptionProvider>
              </AuthProvider>
            </TenantProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}

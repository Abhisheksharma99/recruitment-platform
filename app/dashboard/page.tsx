import { getCurrentUser } from "@/lib/auth"
import { redirect } from "next/navigation"

// Force dynamic rendering since we use cookies
export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  console.log("📊 Dashboard page: Checking authentication...")
  
  const user = await getCurrentUser()

  if (!user) {
    console.log("❌ Dashboard page: User not authenticated, redirecting to login")
    redirect("/login")
    return null
  }

  console.log("📊 Dashboard page: User authenticated, showing redirect message...")

  // ✅ SIMPLIFIED: Don't do role-based redirects here
  // Let the middleware handle routing to appropriate dashboard
  // This page will only show briefly before middleware redirects
  
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Redirecting to your dashboard...</p>
      </div>
    </div>
  )
}
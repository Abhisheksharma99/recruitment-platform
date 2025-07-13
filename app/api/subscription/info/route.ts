import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile } from "@/lib/json-db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Read subscription data from users.json
    const usersData = await readJsonFile("data/users.json")
    const userData = usersData.users.find((u: any) => u.id === user.id)

    if (!userData) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    return NextResponse.json({
      userSubscription: userData.subscription,
      tiers: usersData.subscriptionTiers,
    })
  } catch (error) {
    console.error("Subscription info error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

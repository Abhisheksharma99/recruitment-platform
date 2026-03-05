import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    console.log('=== Update User Features API Started ===')

    // Check authentication
    const user = await getCurrentUser()
    if (!user || user.role !== "super_admin") {
      console.log('Unauthorized access attempt')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { userId } = await params
    const { features } = await request.json()

    console.log('👑 Super admin updating features for user:', userId)
    console.log('👑 New features:', features)

    // Validate input
    if (!Array.isArray(features)) {
      return NextResponse.json({ 
        error: "Features must be an array" 
      }, { status: 400 })
    }

    // Get current user data
    const userResult = await executeQuery(`
      SELECT id, email, name, role, subscription, tenant_id
      FROM users 
      WHERE id = $1
    `, [userId])

    if (userResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "User not found" 
      }, { status: 404 })
    }

    const targetUser = userResult.rows[0]
    let currentSubscription = targetUser.subscription

    // Parse subscription if it's a string
    if (typeof currentSubscription === 'string') {
      try {
        currentSubscription = JSON.parse(currentSubscription)
      } catch (error) {
        console.error('Failed to parse subscription JSON:', error)
        currentSubscription = { tier: "free", features: [] }
      }
    }

    // Update subscription with new features
    const updatedSubscription = {
      ...currentSubscription,
      features: features,
      // Keep existing tier or determine from features
      tier: currentSubscription?.tier || determineTierFromFeatures(features)
    }

    console.log('📋 Updated subscription:', updatedSubscription)

    // Update user in database
    await executeQuery(`
      UPDATE users 
      SET 
        subscription = $1,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [
      JSON.stringify(updatedSubscription),
      userId
    ])

    console.log('✅ User features updated successfully')

    return NextResponse.json({
      success: true,
      message: "User features updated successfully",
      user: {
        id: targetUser.id,
        email: targetUser.email,
        name: targetUser.name,
        role: targetUser.role,
        subscription: updatedSubscription
      }
    })

  } catch (error) {
    console.error('❌ Failed to update user features:', error)
    return NextResponse.json({ 
      error: "Failed to update user features" 
    }, { status: 500 })
  }
}

// Helper function to determine tier based on features
function determineTierFromFeatures(userFeatures: string[]): "free" | "pro" | "enterprise" {
  const enterpriseFeatures = [
    "org_chart_builder", "compensation_modeling", "automated_onboarding",
    "vr_onboarding", "wellbeing_pulse", "credential_vault", "smart_scheduler",
    "custom_integrations", "white_label_branding", "sso_integration",
    "bulk_operations", "video_interviews", "lead_automation", "lead_campaigns",
    "phantombuster_integration"
  ]

  const proFeatures = [
    "ai_resume_matching", "next_best_action", "advanced_analytics",
    "culture_fit_scoring", "skill_gap_analysis", "bias_detection", "advanced_testing",
    "lead_generation", "lead_discovery", "lead_management", "lead_ai_scoring",
    "lead_outreach", "lead_analytics", "lead_sources"
  ]
  
  // Check if user has any enterprise-only features
  const hasEnterpriseFeatures = userFeatures.some(feature => 
    enterpriseFeatures.includes(feature)
  )
  
  if (hasEnterpriseFeatures) return "enterprise"
  
  // Check if user has any pro features
  const hasProFeatures = userFeatures.some(feature => 
    proFeatures.includes(feature)
  )
  
  if (hasProFeatures) return "pro"
  
  return "free"
}
import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'

interface HiringPost {
  id: string
  platform: string
  postId: string
  postUrl?: string
  postTitle?: string
  postContent?: string
  postedDate?: string
  techStack?: string[]
  engagementMetrics?: {
    views?: number
    upvotes?: number
    applications?: number
    comments?: number
  }
  confidenceScore?: number
}

// GET - Fetch hiring posts for a specific lead
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ leadId: string }> }
): Promise<NextResponse> {
  try {
    console.log('=== Hiring Posts API GET Started ===')

    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { leadId } = await params
    if (!leadId) {
      return NextResponse.json({ error: "Lead ID is required" }, { status: 400 })
    }

    console.log(`Fetching hiring posts for lead: ${leadId}`)

    // First, verify the lead exists and belongs to the user's tenant
    const leadQuery = `
      SELECT id, company_name, tenant_id
      FROM leads
      WHERE id = $1 AND tenant_id = $2
    `

    const leadResult = await executeQuery(leadQuery, [leadId, user.tenantId])

    if (leadResult.rows.length === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    // Fetch hiring posts associated with this lead
    const hiringPostsQuery = `
      SELECT
        hp.*,
        lhp.relevance_score
      FROM hiring_posts hp
      INNER JOIN lead_hiring_posts lhp ON hp.id = lhp.hiring_post_id
      WHERE lhp.lead_id = $1 AND hp.tenant_id = $2
      ORDER BY hp.posted_date DESC, hp.created_at DESC
    `

    const hiringPostsResult = await executeQuery(hiringPostsQuery, [leadId, user.tenantId])
    const rawHiringPosts = hiringPostsResult.rows

    // Transform database fields to match frontend expectations
    const hiringPosts: HiringPost[] = rawHiringPosts.map(post => ({
      id: post.id,
      platform: post.platform,
      postId: post.post_id,
      postUrl: post.post_url,
      postTitle: post.post_title,
      postContent: post.post_content,
      postedDate: post.posted_date,
      techStack: post.tech_stack || [],
      engagementMetrics: post.engagement_metrics || {},
      confidenceScore: post.confidence_score,
      relevanceScore: post.relevance_score
    }))

    console.log(`Successfully fetched ${hiringPosts.length} hiring posts for lead ${leadId}`)

    return NextResponse.json({
      success: true,
      hiringPosts,
      lead: {
        id: leadResult.rows[0].id,
        companyName: leadResult.rows[0].company_name
      }
    })

  } catch (error) {
    console.error('Error fetching hiring posts:', error)
    return NextResponse.json({
      error: "Failed to fetch hiring posts"
    }, { status: 500 })
  }
}

// POST - Associate a hiring post with a lead
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ leadId: string }> }
): Promise<NextResponse> {
  try {
    console.log('=== Hiring Posts Association API POST Started ===')

    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { leadId } = await params
    const { hiringPostId, relevanceScore } = await request.json()

    if (!leadId || !hiringPostId) {
      return NextResponse.json({
        error: "Lead ID and Hiring Post ID are required"
      }, { status: 400 })
    }

    console.log(`Associating hiring post ${hiringPostId} with lead ${leadId}`)

    // Verify both lead and hiring post exist
    const leadCheck = await executeQuery(
      'SELECT id FROM leads WHERE id = $1 AND tenant_id = $2',
      [leadId, user.tenantId]
    )

    const postCheck = await executeQuery(
      'SELECT id FROM hiring_posts WHERE id = $1 AND tenant_id = $2',
      [hiringPostId, user.tenantId]
    )

    if (leadCheck.rows.length === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    if (postCheck.rows.length === 0) {
      return NextResponse.json({ error: "Hiring post not found" }, { status: 404 })
    }

    // Create the association
    const associationId = `lhp_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    const insertQuery = `
      INSERT INTO lead_hiring_posts (
        id, lead_id, hiring_post_id, relevance_score, created_at
      )
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (lead_id, hiring_post_id)
      DO UPDATE SET
        relevance_score = EXCLUDED.relevance_score,
        created_at = EXCLUDED.created_at
      RETURNING *
    `

    const result = await executeQuery(insertQuery, [
      associationId,
      leadId,
      hiringPostId,
      relevanceScore || null,
      new Date().toISOString()
    ])

    console.log(`Successfully associated hiring post ${hiringPostId} with lead ${leadId}`)

    return NextResponse.json({
      success: true,
      association: result.rows[0]
    })

  } catch (error) {
    console.error('Error associating hiring post:', error)
    return NextResponse.json({
      error: "Failed to associate hiring post"
    }, { status: 500 })
  }
}

// DELETE - Remove association between hiring post and lead
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ leadId: string }> }
): Promise<NextResponse> {
  try {
    console.log('=== Hiring Posts Disassociation API DELETE Started ===')

    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { leadId } = await params
    const { hiringPostId } = await request.json()

    if (!leadId || !hiringPostId) {
      return NextResponse.json({
        error: "Lead ID and Hiring Post ID are required"
      }, { status: 400 })
    }

    console.log(`Removing association between hiring post ${hiringPostId} and lead ${leadId}`)

    // Remove the association
    const deleteQuery = `
      DELETE FROM lead_hiring_posts
      WHERE lead_id = $1 AND hiring_post_id = $2
      RETURNING *
    `

    const result = await executeQuery(deleteQuery, [leadId, hiringPostId])

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Association not found" }, { status: 404 })
    }

    console.log(`Successfully removed association between hiring post ${hiringPostId} and lead ${leadId}`)

    return NextResponse.json({
      success: true,
      message: "Association removed successfully"
    })

  } catch (error) {
    console.error('Error removing hiring post association:', error)
    return NextResponse.json({
      error: "Failed to remove association"
    }, { status: 500 })
  }
}
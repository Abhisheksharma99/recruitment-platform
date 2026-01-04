import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: candidateId } = await params
    console.log(`🔍 GET AI Analysis for candidate: ${candidateId}`)

    const user = await getCurrentUser()
    console.log(`👤 Current user: ${user?.id} (${user?.role}) - tenant: ${user?.tenantId}`)

    if (!user) {
      console.log('❌ Unauthorized: No user found')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get existing AI analysis for this candidate
    console.log('🔍 Querying database for AI analysis...')
    const result = await executeQuery(`
      SELECT ai_analysis, analysis_generated_at, id, tenant_id
      FROM candidates
      WHERE id = $1 AND (tenant_id = $2 OR $3 = 'super_admin')
    `, [candidateId, user.tenantId, user.role])

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 })
    }

    const candidate = result.rows[0]

    // Safely parse the AI analysis JSON
    let aiAnalysis = null
    if (candidate.ai_analysis) {
      try {
        // Handle case where ai_analysis might be "[object Object]" or other invalid JSON
        if (typeof candidate.ai_analysis === 'string') {
          if (candidate.ai_analysis === '[object Object]' || candidate.ai_analysis.startsWith('[object')) {
            console.warn('Invalid ai_analysis data detected, clearing it')
            // Clear the invalid data
            await executeQuery(`
              UPDATE candidates SET ai_analysis = NULL, analysis_generated_at = NULL
              WHERE id = $1
            `, [candidateId])
            aiAnalysis = null
          } else {
            aiAnalysis = JSON.parse(candidate.ai_analysis)
          }
        } else if (typeof candidate.ai_analysis === 'object') {
          aiAnalysis = candidate.ai_analysis
        }
      } catch (parseError) {
        console.error('Failed to parse ai_analysis JSON:', parseError)
        console.error('Invalid ai_analysis content:', candidate.ai_analysis)
        // Clear the invalid data
        await executeQuery(`
          UPDATE candidates SET ai_analysis = NULL, analysis_generated_at = NULL
          WHERE id = $1
        `, [candidateId])
        aiAnalysis = null
      }
    }

    return NextResponse.json({
      success: true,
      aiAnalysis,
      generatedAt: candidate.analysis_generated_at,
      hasExistingAnalysis: !!aiAnalysis
    })

  } catch (error) {
    console.error('Error fetching AI analysis:', error)
    return NextResponse.json({
      error: "Failed to fetch AI analysis"
    }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: candidateId } = await params
    console.log(`🔄 POST AI Analysis for candidate: ${candidateId}`)

    const user = await getCurrentUser()
    console.log(`👤 Current user: ${user?.id} (${user?.role}) - tenant: ${user?.tenantId}`)

    if (!user) {
      console.log('❌ Unauthorized: No user found')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { aiAnalysis } = await request.json()
    console.log(`📊 AI analysis data received:`, Object.keys(aiAnalysis || {}))

    if (!aiAnalysis) {
      console.log('❌ No AI analysis data provided')
      return NextResponse.json({
        error: "AI analysis data is required"
      }, { status: 400 })
    }

    // Update candidate with new AI analysis
    console.log(`🔧 Updating candidate ${candidateId} for tenant ${user.tenantId}`)
    const result = await executeQuery(`
      UPDATE candidates
      SET ai_analysis = $1, analysis_generated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND (tenant_id = $3 OR $4 = 'super_admin')
      RETURNING id, analysis_generated_at, tenant_id
    `, [
      JSON.stringify(aiAnalysis),
      candidateId,
      user.tenantId,
      user.role
    ])

    console.log(`📝 Database update result: ${result.rows.length} rows affected`)

    if (result.rows.length > 0) {
      console.log(`✅ Updated candidate:`, result.rows[0])
    }

    if (result.rows.length === 0) {
      console.log(`❌ No rows updated. Checking if candidate exists...`)

      // Check if candidate exists at all
      const candidateCheck = await executeQuery(`
        SELECT id, tenant_id, name FROM candidates WHERE id = $1
      `, [candidateId])

      if (candidateCheck.rows.length === 0) {
        console.log(`❌ Candidate ${candidateId} not found in database`)
      } else {
        console.log(`⚠️ Candidate exists but tenant mismatch. Candidate tenant: ${candidateCheck.rows[0].tenant_id}, User tenant: ${user.tenantId}`)
      }

      return NextResponse.json({
        error: "Candidate not found or access denied"
      }, { status: 404 })
    }

    console.log(`🎉 AI analysis saved successfully for candidate ${candidateId}`)
    return NextResponse.json({
      success: true,
      message: "AI analysis saved successfully",
      generatedAt: result.rows[0].analysis_generated_at
    })

  } catch (error) {
    console.error('❌ Error saving AI analysis:', error)
    return NextResponse.json({
      error: "Failed to save AI analysis"
    }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: candidateId } = await params
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Clear AI analysis for this candidate
    const result = await executeQuery(`
      UPDATE candidates
      SET ai_analysis = NULL, analysis_generated_at = NULL
      WHERE id = $1 AND (tenant_id = $2 OR $3 = 'super_admin')
      RETURNING id
    `, [candidateId, user.tenantId, user.role])

    if (result.rows.length === 0) {
      return NextResponse.json({
        error: "Candidate not found or access denied"
      }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      message: "AI analysis cleared successfully"
    })

  } catch (error) {
    console.error('Error clearing AI analysis:', error)
    return NextResponse.json({
      error: "Failed to clear AI analysis"
    }, { status: 500 })
  }
}
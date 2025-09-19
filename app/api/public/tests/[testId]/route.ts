import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"

export async function GET(request: NextRequest, { params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params
  
  try {
    // Get test assignment details - public access for candidates
    const result = await executeQuery(`
      SELECT 
        ta.id, ta.uuid, ta.candidate_name as "candidateName",
        ta.candidate_email as "candidateEmail", ta.type, 
        ta.difficulty, ta.role, ta.questions, ta.duration, ta.status, 
        ta.assigned_by_name as "assignedByName", ta.expires_at as "expiresAt",
        ta.created_at as "createdAt", ta.instructions,
        ta.role as "jobTitle"
      FROM test_assignments ta
      WHERE ta.uuid = $1 AND ta.status IN ('assigned', 'pending', 'in_progress')
    `, [testId])

    if (result.rows.length === 0) {
      return NextResponse.json({ 
        error: "Test not found, completed, or expired" 
      }, { status: 404 })
    }

    const testData = result.rows[0]
    
    // Check if test has expired
    if (new Date(testData.expiresAt) < new Date()) {
      await executeQuery(`
        UPDATE test_assignments 
        SET status = 'expired' 
        WHERE uuid = $1
      `, [testId])
      
      return NextResponse.json({ 
        error: "Test has expired" 
      }, { status: 410 })
    }
    
    // Parse questions from JSONB stored as JSON string
    let questions = []
    try {
      if (typeof testData.questions === 'string') {
        questions = JSON.parse(testData.questions)
      } else if (Array.isArray(testData.questions)) {
        questions = testData.questions
      } else {
        questions = []
      }
    } catch (e) {
      console.error('Error parsing questions:', e, testData.questions)
      questions = []
    }

    return NextResponse.json({
      ...testData,
      questions
    })

  } catch (error) {
    console.error("Error fetching public test details:", error)
    return NextResponse.json({ 
      error: "Failed to fetch test details" 
    }, { status: 500 })
  }
}
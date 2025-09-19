import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { randomUUID } from "crypto"

export async function POST(request: NextRequest, { params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params
  
  try {
    const { answers, autoSubmit = false, timeSpent, monitoringData } = await request.json()
    
    if (!answers) {
      return NextResponse.json({ error: "Answers are required" }, { status: 400 })
    }

    // Get test assignment details
    const testResult = await executeQuery(`
      SELECT id, candidate_email, candidate_name, duration, questions, status
      FROM test_assignments 
      WHERE uuid = $1
    `, [testId])

    if (testResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Test not found" 
      }, { status: 404 })
    }

    const test = testResult.rows[0]
    
    if (test.status === 'completed') {
      return NextResponse.json({ 
        error: "Test already submitted" 
      }, { status: 400 })
    }

    // Calculate score
    let totalQuestions = 0
    let correctAnswers = 0
    
    try {
      const questions = typeof test.questions === 'string' 
        ? JSON.parse(test.questions) 
        : (Array.isArray(test.questions) ? test.questions : [])
      totalQuestions = questions.length
      
      questions.forEach((question: any) => {
        if (question.type === 'mcq' && answers[question.id] !== undefined) {
          if (answers[question.id] === question.correctAnswer) {
            correctAnswers++
          }
        }
        // For coding questions, we'll need AI evaluation later
      })
    } catch (e) {
      console.error('Error parsing questions for scoring:', e)
    }

    const score = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0
    const submissionId = randomUUID()

    // Create submission record
    await executeQuery(`
      INSERT INTO test_submissions (
        submission_id, test_id, candidate_id, answers, score, 
        time_spent, status, submitted_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
    `, [
      submissionId,
      testId,  // Use UUID instead of database ID
      test.candidate_email,  // Use email as candidate_id
      JSON.stringify(answers),
      score,
      timeSpent || 0,
      'submitted'
    ])

    // Update test assignment with monitoring data
    await executeQuery(`
      UPDATE test_assignments 
      SET 
        status = 'completed',
        score = $2,
        completed_at = CURRENT_TIMESTAMP,
        result_data = jsonb_build_object(
          'submissionId', $3::text,
          'totalQuestions', $4::integer,
          'correctAnswers', $5::integer,
          'timeSpent', $6::integer,
          'autoSubmitted', $7::boolean,
          'monitoringData', $8::jsonb
        )
      WHERE uuid = $1
    `, [testId, score, submissionId, totalQuestions, correctAnswers, timeSpent || 0, autoSubmit, JSON.stringify(monitoringData || {})])

    // Send confirmation email to candidate
    try {
      await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/emails/test-submission`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidateEmail: test.candidate_email,
          candidateName: test.candidate_name,
          submissionId,
          score,
          totalQuestions,
          correctAnswers
        })
      })
    } catch (emailError) {
      console.error('Failed to send confirmation email:', emailError)
      // Don't fail the submission if email fails
    }

    return NextResponse.json({ 
      submissionId,
      score,
      totalQuestions,
      correctAnswers,
      message: "Test submitted successfully"
    })

  } catch (error) {
    console.error("Error submitting test:", error)
    return NextResponse.json({ error: "Failed to submit test" }, { status: 500 })
  }
}
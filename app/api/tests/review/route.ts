import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile, writeJsonFile } from "@/lib/json-db"

export async function GET() {
  try {
    // Read submissions and assignments
    const submissions = await readJsonFile("data/test-submissions.json")
    const assignments = await readJsonFile("data/test-assignments.json")

    // Combine submission data with assignment details
    const enrichedSubmissions =
      submissions.submissions?.map((submission: any) => {
        const assignment = assignments.assignments?.find((a: any) => a.id === submission.testId)
        return {
          ...submission,
          candidateName: assignment?.candidateName || "Unknown",
          candidateEmail: assignment?.candidateEmail || "Unknown",
          testType: assignment?.type || "Unknown",
          difficulty: assignment?.difficulty || "Unknown",
          role: assignment?.role || "Unknown",
          totalQuestions: assignment?.questions?.length || 0,
        }
      }) || []

    return NextResponse.json({ submissions: enrichedSubmissions })
  } catch (error) {
    console.error("Error fetching submissions:", error)
    return NextResponse.json({ error: "Failed to fetch submissions" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { testId, candidateId, submissionId, score, remarks } = body

    // Read existing results
    const results = await readJsonFile("data/test-results.json")

    // Create or update result
    const existingResultIndex = results.results?.findIndex(
      (r: any) => r.testId === testId && r.candidateId === candidateId,
    )

    const newResult = {
      testId,
      candidateId,
      submissionId,
      score,
      remarks: remarks || "",
      reviewedBy: "admin_001", // This would come from session in real app
      reviewedAt: new Date().toISOString(),
    }

    results.results = results.results || []

    if (existingResultIndex !== -1) {
      results.results[existingResultIndex] = newResult
    } else {
      results.results.push(newResult)
    }

    // Save updated results
    await writeJsonFile("data/test-results.json", results)

    // Update submission status
    const submissions = await readJsonFile("data/test-submissions.json")
    const submissionIndex = submissions.submissions?.findIndex((s: any) => s.submissionId === submissionId)

    if (submissionIndex !== -1) {
      submissions.submissions[submissionIndex].status = "reviewed"
      submissions.submissions[submissionIndex].score = score
      await writeJsonFile("data/test-submissions.json", submissions)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error submitting review:", error)
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 })
  }
}

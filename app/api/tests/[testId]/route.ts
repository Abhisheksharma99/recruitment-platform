import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile, writeJsonFile } from "@/lib/json-db"

type TestAssignment = {
  testId: string
  studentId: string
  submissionId?: string
}

type TestSubmission = {
  id: string
  testId: string
  studentId: string
  answers: { [key: string]: string }
}

export async function GET(request: NextRequest, { params }: { params: { testId: string } }) {
  const testId = params.testId

  try {
    const testAssignments: TestAssignment[] = await readJsonFile("data/test-assignments.json")

    const assignmentsForTest = testAssignments.filter((assignment) => assignment.testId === testId)

    return NextResponse.json(assignmentsForTest)
  } catch (error) {
    console.error("Error reading or processing data:", error)
    return NextResponse.json({ error: "Failed to read test assignments" }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: { testId: string } }) {
  const testId = params.testId

  try {
    const data = await request.json()
    const { studentId, answers } = data

    if (!studentId || !answers) {
      return NextResponse.json({ error: "Missing studentId or answers" }, { status: 400 })
    }

    const submissionId = crypto.randomUUID()

    // Read existing submissions
    const testSubmissions: TestSubmission[] = await readJsonFile("data/test-submissions.json")

    // Create new submission
    const newSubmission: TestSubmission = {
      id: submissionId,
      testId: testId,
      studentId: studentId,
      answers: answers,
    }

    // Write the updated submissions back to the file
    await writeJsonFile("data/test-submissions.json", [...testSubmissions, newSubmission])

    // Read existing assignments
    const testAssignments: TestAssignment[] = await readJsonFile("data/test-assignments.json")

    // Find the assignment and update it with the submissionId
    const assignmentIndex = testAssignments.findIndex(
      (assignment) => assignment.testId === testId && assignment.studentId === studentId,
    )

    if (assignmentIndex === -1) {
      // Create a new assignment if one doesn't exist
      const newAssignment: TestAssignment = {
        testId: testId,
        studentId: studentId,
        submissionId: submissionId,
      }
      await writeJsonFile("data/test-assignments.json", [...testAssignments, newAssignment])
    } else {
      testAssignments[assignmentIndex] = {
        ...testAssignments[assignmentIndex],
        submissionId: submissionId,
      }

      await writeJsonFile("data/test-assignments.json", testAssignments)
    }

    return NextResponse.json({ submissionId }, { status: 201 })
  } catch (error) {
    console.error("Error processing submission:", error)
    return NextResponse.json({ error: "Failed to process test submission" }, { status: 500 })
  }
}

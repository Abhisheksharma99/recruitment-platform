import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    // CRITICAL SECURITY: Only authenticated users with proper roles can generate tests
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admins, recruiters, and super_admins can generate test questions
    if (!["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden - Insufficient permissions" }, { status: 403 })
    }
    const body = await request.json()
    const { role, difficulty, type, count = 5 } = body

    // Mock AI question generation
    // In a real app, this would call an AI service like OpenAI
    const generateMCQQuestions = (role: string, difficulty: string, count: number) => {
      const questionTemplates = {
        "Frontend Developer": {
          junior: [
            {
              question: "What is the purpose of the 'key' prop in React?",
              options: [
                "To uniquely identify elements in a list",
                "To encrypt component data",
                "To set component priority",
                "To define component styling",
              ],
              correctAnswer: 0,
            },
            {
              question: "Which CSS property is used to make text bold?",
              options: ["font-style", "font-weight", "text-decoration", "font-size"],
              correctAnswer: 1,
            },
          ],
          mid: [
            {
              question: "What is the virtual DOM in React?",
              options: [
                "A JavaScript representation of the real DOM",
                "A browser API for DOM manipulation",
                "A CSS framework for styling",
                "A database for storing component state",
              ],
              correctAnswer: 0,
            },
            {
              question: "Which hook is used for side effects in React?",
              options: ["useState", "useEffect", "useContext", "useReducer"],
              correctAnswer: 1,
            },
          ],
          senior: [
            {
              question: "What is the difference between useMemo and useCallback?",
              options: [
                "useMemo memoizes values, useCallback memoizes functions",
                "useMemo is for state, useCallback is for effects",
                "They are identical in functionality",
                "useMemo is deprecated, useCallback is preferred",
              ],
              correctAnswer: 0,
            },
          ],
        },
      }

      const templates =
        questionTemplates[role as keyof typeof questionTemplates]?.[
          difficulty as keyof (typeof questionTemplates)["Frontend Developer"]
        ] || []

      return templates.slice(0, count).map((template, index) => ({
        id: `ai_q_${Date.now()}_${index}`,
        type: "mcq",
        ...template,
      }))
    }

    const generateCodingQuestions = (role: string, difficulty: string, count: number) => {
      const codingTemplates = {
        "Frontend Developer": {
          junior: [
            {
              question: "Write a function that takes an array of numbers and returns the sum of all even numbers.",
              testCases: [
                { input: "[1, 2, 3, 4, 5, 6]", output: "12" },
                { input: "[1, 3, 5]", output: "0" },
              ],
            },
          ],
          mid: [
            {
              question: "Implement a function that debounces another function call.",
              testCases: [{ input: "debounce(fn, 100)", output: "Function that delays execution by 100ms" }],
            },
          ],
          senior: [
            {
              question: "Create a custom React hook that manages localStorage with automatic JSON serialization.",
              testCases: [{ input: "useLocalStorage('key', defaultValue)", output: "[value, setValue] tuple" }],
            },
          ],
        },
      }

      const templates =
        codingTemplates[role as keyof typeof codingTemplates]?.[
          difficulty as keyof (typeof codingTemplates)["Frontend Developer"]
        ] || []

      return templates.slice(0, count).map((template, index) => ({
        id: `ai_c_${Date.now()}_${index}`,
        type: "coding",
        ...template,
      }))
    }

    let questions: any[] = []

    if (type === "mcq" || type === "both") {
      questions = [
        ...questions,
        ...generateMCQQuestions(role, difficulty, Math.ceil(count / (type === "both" ? 2 : 1))),
      ]
    }

    if (type === "coding" || type === "both") {
      questions = [
        ...questions,
        ...generateCodingQuestions(role, difficulty, Math.ceil(count / (type === "both" ? 2 : 1))),
      ]
    }

    // Simulate AI processing delay
    await new Promise((resolve) => setTimeout(resolve, 1000))

    return NextResponse.json({ questions })
  } catch (error) {
    console.error("Error generating questions:", error)
    return NextResponse.json({ error: "Failed to generate questions" }, { status: 500 })
  }
}

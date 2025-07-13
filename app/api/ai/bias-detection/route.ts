import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { jobDescription } = await request.json()

    // Simulate AI processing delay
    await new Promise((resolve) => setTimeout(resolve, 1500))

    // Mock bias detection analysis
    const biasPatterns = [
      {
        pattern: /\b(young|youthful|energetic|digital native)\b/gi,
        type: "age",
        severity: "high",
        suggestion: "Remove age-related terms. Focus on skills and experience instead.",
      },
      {
        pattern: /\b(guys|dudes|brotherhood|fraternity)\b/gi,
        type: "gender",
        severity: "high",
        suggestion: "Use gender-neutral terms like 'team members' or 'colleagues'.",
      },
      {
        pattern: /\b(native speaker|mother tongue)\b/gi,
        type: "race",
        severity: "medium",
        suggestion: "Use 'fluent in' or 'proficient in' instead of native speaker requirements.",
      },
      {
        pattern: /\b(ivy league|prestigious university|top-tier school)\b/gi,
        type: "education",
        severity: "medium",
        suggestion: "Focus on relevant skills rather than specific educational institutions.",
      },
      {
        pattern: /\b(rockstar|ninja|guru|wizard)\b/gi,
        type: "experience",
        severity: "low",
        suggestion: "Use professional titles and clear job descriptions.",
      },
    ]

    const detections = []
    let overallScore = 100

    for (const pattern of biasPatterns) {
      const matches = jobDescription.match(pattern.pattern)
      if (matches) {
        for (const match of matches) {
          const startIndex = jobDescription.indexOf(match)
          detections.push({
            type: pattern.type,
            severity: pattern.severity,
            text: match,
            suggestion: pattern.suggestion,
            startIndex,
            endIndex: startIndex + match.length,
          })

          // Reduce score based on severity
          const penalty = pattern.severity === "high" ? 15 : pattern.severity === "medium" ? 10 : 5
          overallScore -= penalty
        }
      }
    }

    overallScore = Math.max(0, overallScore)

    console.log("Bias Detection Analysis:", { detections, overallScore })

    return NextResponse.json({ detections, overallScore })
  } catch (error) {
    console.error("Bias detection error:", error)
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 })
  }
}

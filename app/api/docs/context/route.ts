import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = searchParams.get("page") || ""

    const result = await executeQuery(`
      SELECT id, title, category, tags, content, url, relevant_pages as "relevantPages"
      FROM docs
      WHERE relevant_pages::text LIKE $1
      ORDER BY title
    `, [`%${page}%`])

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Context docs fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

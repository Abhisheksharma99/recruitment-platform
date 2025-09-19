import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { CompanyDataAgent } from "@/lib/agents/company-data-agent";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { companyUrl } = await request.json();

    if (!companyUrl) {
      return NextResponse.json(
        { error: "Company URL is required" },
        { status: 400 }
      );
    }

    // Validate URL format
    try {
      new URL(companyUrl.startsWith('http') ? companyUrl : `https://${companyUrl}`);
    } catch {
      return NextResponse.json(
        { error: "Invalid URL format" },
        { status: 400 }
      );
    }

    // Initialize company data agent
    const agent = new CompanyDataAgent(user.tenantId, user.id);

    // Extract company data
    const result = await agent.gatherCompanyData(companyUrl);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Failed to extract company data" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      companyData: result.metadata?.companyData,
      confidence: result.metadata?.confidence,
      sources: result.metadata?.sources,
      message: "Company data extracted successfully"
    });

  } catch (error) {
    console.error("Error extracting company data:", error);
    return NextResponse.json(
      { error: "Failed to extract company data" },
      { status: 500 }
    );
  }
}
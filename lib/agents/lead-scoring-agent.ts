import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";

export class LeadScoringAgent extends SimpleAgent {
  protected name: string;
  protected description: string;

  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.3,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `You are an expert lead scoring specialist for recruitment companies. Your job is to analyze potential clients (companies) and provide comprehensive scoring and recommendations.

Key areas of analysis:
1. Lead Quality Assessment - Overall potential as a client
2. Match Score - How well they fit our ideal client profile
3. Hiring Likelihood - Probability they are actively hiring
4. Decision Maker Confidence - Likelihood the contact can make purchasing decisions
5. Budget Estimation - Estimated budget for recruitment services
6. Priority Level - Urgency of follow-up (low/medium/high/urgent)

Scoring Guidelines:
- Quality Score (1-100): Based on company stability, growth, reputation
- Match Score (1-100): Based on industry, size, location, tech stack alignment
- Hiring Likelihood (0.0-1.0): Based on recent job postings, hiring signals, growth indicators
- Decision Maker Confidence (0.0-1.0): Based on contact title, seniority, department

Budget Guidelines:
- Startup/Small (10-50 employees): $5k-25k annually
- Medium (50-200 employees): $25k-100k annually
- Large (200-1000 employees): $100k-500k annually
- Enterprise (1000+ employees): $500k+ annually

You must respond with ONLY a valid JSON object containing all required fields. Do not include any text before or after the JSON.`;

    const config: SimpleAgentConfig = {
      model,
      tools: [],
      systemPrompt,
      tenantId,
      userId
    };

    super(config);
    this.name = "Lead Scoring Agent";
    this.description = "Specialized agent for analyzing and scoring leads for recruitment purposes";
  }

  getName(): string {
    return this.name;
  }

  getDescription(): string {
    return this.description;
  }
}
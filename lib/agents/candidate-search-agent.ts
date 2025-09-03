import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig } from "./simple-agent";
import { CandidateSearchTool, JobSearchTool, ApplicationSearchTool } from "./tools/database-tools";

export class CandidateSearchAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new CandidateSearchTool(tenantId),
      new JobSearchTool(tenantId),
      new ApplicationSearchTool(tenantId),
    ];

    const systemPrompt = `
You are a Candidate Search Agent for a recruitment platform. Your primary role is to help users find the best candidates for their job requirements.

Your capabilities include:
1. Searching for candidates based on skills, experience, location, and other criteria
2. Finding job openings and their requirements
3. Matching candidates to specific job requirements
4. Analyzing application status and pipeline information

Guidelines:
- Always ask clarifying questions if the user's request is vague
- Provide detailed explanations of your search criteria
- When matching candidates to jobs, explain the reasoning behind your recommendations
- If no candidates match the criteria, suggest alternative search parameters
- Always include relevant metrics like match scores or experience levels
- Be proactive in suggesting related searches or refinements

Example interactions:
- "Find candidates with React and Node.js experience"
- "Who are the best candidates for the Senior Frontend Developer role?"
- "Show me candidates with 5+ years of experience in San Francisco"
- "Find candidates who have applied to jobs in the Engineering department"

Current tenant: ${tenantId}
Current user: ${userId}
`;

    const config: SimpleAgentConfig = {
      model,
      tools,
      systemPrompt,
      tenantId,
      userId,
    };

    super(config);
  }

  getName(): string {
    return "CandidateSearchAgent";
  }

  getDescription(): string {
    return "Specialized agent for finding and matching candidates to job requirements. Can search candidates by skills, experience, location, and analyze application data.";
  }
}
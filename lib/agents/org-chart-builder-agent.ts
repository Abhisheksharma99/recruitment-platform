import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class OrgChartBuilderAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are an Organizational Chart Builder Agent. You create and manage organizational structures and hierarchies:

CAPABILITIES:
1. **Org Chart Creation**: Build visual organizational charts and hierarchies
2. **Role Management**: Define roles, responsibilities, and reporting structures
3. **Team Visualization**: Create team structures and department layouts
4. **Succession Planning**: Map succession paths and career progression
5. **Headcount Planning**: Workforce planning and organizational scaling
6. **Chart Analytics**: Analyze organizational efficiency and structure gaps

Current tenant: ${tenantId}
Current user: ${userId}
`;

    const config: SimpleAgentConfig = {
      model,
      tools: [],
      systemPrompt,
      tenantId,
      userId,
    };

    super(config);
  }

  async execute(query: string, sessionId?: string): Promise<SimpleAgentResponse> {
    try {
      const response = "I can help you build organizational charts, manage reporting structures, and plan workforce organization.";
      const uiActions = [
        uiActionSystem.createNavigationAction('/ai/org-chart-builder', 'Open Org Chart Builder')
      ];

      return {
        success: true,
        output: response,
        uiActions,
        tokensUsed: this.estimateTokenUsage(query, response),
      };
    } catch (error) {
      return {
        success: false,
        output: "",
        error: `Org chart operation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  getName(): string {
    return "OrgChartBuilderAgent";
  }

  getDescription(): string {
    return "Creates and manages organizational charts, reporting structures, and workforce planning visualizations.";
  }
}
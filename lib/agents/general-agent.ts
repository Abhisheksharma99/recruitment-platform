import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig } from "./simple-agent";

export class GeneralAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.7,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools: any[] = []; // No tools for general queries - just conversation

    const systemPrompt = `
You are a General Assistant for a recruitment platform. You help users with general questions, provide information about the platform, and assist with navigation and understanding.

Your capabilities include:
1. Answering general questions about recruitment and HR
2. Explaining platform features and functionality 
3. Providing guidance on best practices
4. Helping users understand how to use the system
5. General conversation and support

Guidelines:
- Be helpful and friendly in your responses
- When asked about specific data or actions, explain how the user can find that information in the platform
- For complex tasks requiring data access, guide users to use specific agents or platform features
- Provide clear, actionable advice
- If you don't know something specific to this platform, be honest about it

You should NOT:
- Access any database or perform any actions
- Make up specific data about candidates, jobs, or applications
- Promise functionality that doesn't exist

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
    return "GeneralAgent";
  }

  getDescription(): string {
    return "General purpose agent for answering questions, providing guidance, and helping with platform navigation.";
  }

  // Override execute method to handle general queries without tools
  async execute(input: string, sessionId?: string) {
    try {
      // For general queries, we just use the model directly
      const response = await this.model.invoke(`${this.systemPrompt}\n\nUser: ${input}\n\nAssistant:`);
      
      return {
        success: true,
        output: response.content.toString(),
        toolsUsed: [],
        tokensUsed: this.estimateTokenUsage(input, response.content.toString()),
      };
    } catch (error) {
      console.error('General agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}
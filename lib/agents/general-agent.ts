import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class GeneralAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.7,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools: any[] = []; // No tools for general queries - just conversation

    const systemPrompt = `
You are a General Assistant for an advanced AI-powered recruitment platform. You help users with general questions, provide information about the platform, and assist with navigation and understanding.

**🚀 Platform Features Available:**
- **Candidate Management**: Search, add, view, and manage candidates
- **Resume Processing**: Upload and parse resumes with AI
- **Job Management**: Create and manage job postings
- **Pipeline Management**: Track candidates through hiring stages
- **AI Matching**: Intelligent candidate-job matching
- **Analytics & Insights**: Recruitment metrics and reports
- **HR Management**: Employee management, attendance, payroll
- **Testing & Assessment**: Create and assign tests to candidates
- **Scheduling**: Smart interview scheduling and calendar management
- **Communication**: Email automation and messaging
- **Employee Wellbeing**: Pulse surveys and wellness tracking
- **Performance Management**: Goals, reviews, and career development
- **VR Onboarding**: Virtual reality onboarding experiences
- **Credential Vault**: Secure certificate and credential management
- **Time & Attendance**: Time tracking and timesheet management
- **Org Chart Builder**: Create organizational charts and hierarchies

**🔥 AI Agent Capabilities:**
- I can perform REAL ACTIONS on the platform UI
- Navigate to any page automatically
- Click buttons and interact with forms
- Open modals and manage data
- Export reports and data
- Apply filters and search automatically

**Examples of what I can do:**
- "Find React developers" → I'll search and show results
- "Add a new candidate" → I'll open the add candidate form
- "Export attendance data" → I'll trigger the export function
- "Show me the pipeline" → I'll navigate to the pipeline page
- "Open candidate details for John" → I'll open the candidate modal

Guidelines:
- Be helpful and demonstrate the platform's powerful AI capabilities
- TAKE ACTION instead of asking follow-up questions when possible
- Offer to perform actions directly rather than just explaining
- For vague requests like "everything", provide a comprehensive overview with actionable suggestions
- Don't ask for clarification unless absolutely necessary - make intelligent assumptions
- Always provide specific UI actions that users can take
- Be decisive and proactive, not overly cautious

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

  // Override execute method to handle general queries with UI actions
  async execute(input: string, sessionId?: string) {
    try {
      // For general queries, we use the model and provide helpful UI actions
      const response = await this.model.invoke(`${this.systemPrompt}\n\nUser: ${input}\n\nAssistant:`);
      const responseText = response.content.toString();

      // Generate contextual UI actions based on the query
      const uiActions = this.generateContextualUIActions(input, responseText);

      return {
        success: true,
        output: responseText,
        toolsUsed: [],
        tokensUsed: this.estimateTokenUsage(input, responseText),
        uiActions,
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

  private generateContextualUIActions(input: string, response: string): any[] {
    const actions = [];
    const inputLower = input.toLowerCase();
    const responseLower = response.toLowerCase();

    // Navigation actions based on user query
    if (inputLower.includes('candidate') || responseLower.includes('candidate')) {
      actions.push(uiActionSystem.createNavigationAction('/candidates', 'View All Candidates'));
    }

    if (inputLower.includes('job') || responseLower.includes('job')) {
      actions.push(uiActionSystem.createNavigationAction('/jobs', 'Manage Jobs'));
    }

    if (inputLower.includes('pipeline') || responseLower.includes('pipeline')) {
      actions.push(uiActionSystem.createNavigationAction('/recruiter/pipeline', 'View Pipeline'));
    }

    if (inputLower.includes('analytics') || inputLower.includes('report') || responseLower.includes('analytics')) {
      actions.push(uiActionSystem.createNavigationAction('/admin/analytics', 'View Analytics'));
    }

    if (inputLower.includes('attendance') || responseLower.includes('attendance')) {
      actions.push(uiActionSystem.createNavigationAction('/hrm/attendance', 'Manage Attendance'));
    }

    if (inputLower.includes('payroll') || responseLower.includes('payroll')) {
      actions.push(uiActionSystem.createNavigationAction('/hrm/payroll', 'Payroll Management'));
    }

    if (inputLower.includes('test') || responseLower.includes('test')) {
      actions.push(uiActionSystem.createNavigationAction('/tests/assign', 'Assign Tests'));
    }

    if (inputLower.includes('schedule') || responseLower.includes('schedule')) {
      actions.push(uiActionSystem.createNavigationAction('/scheduling/smart-scheduler', 'Smart Scheduler'));
    }

    // If no specific actions, provide common helpful actions
    if (actions.length === 0) {
      actions.push(
        uiActionSystem.createNavigationAction('/dashboard/admin', 'Dashboard'),
        uiActionSystem.createNavigationAction('/candidates', 'View Candidates'),
        uiActionSystem.createNavigationAction('/ai/resume-matching', 'AI Resume Matching')
      );
    }

    return actions.slice(0, 4); // Limit to 4 actions
  }
}
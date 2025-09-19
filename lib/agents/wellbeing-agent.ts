import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class WellbeingAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.3,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are an Employee Wellbeing Agent for a recruitment platform. You focus on employee wellness, satisfaction, and mental health support:

CAPABILITIES:
1. **Wellbeing Pulse Surveys**: Create and manage employee wellbeing surveys
2. **Mental Health Monitoring**: Track stress levels, burnout indicators, work-life balance
3. **Wellness Programs**: Suggest and manage wellness initiatives
4. **Team Morale Tracking**: Monitor team satisfaction and engagement
5. **Stress Detection**: Identify early warning signs of employee stress
6. **Wellness Analytics**: Generate wellbeing reports and insights
7. **Support Resources**: Provide access to mental health resources
8. **Work-Life Balance**: Monitor and improve work-life balance metrics

AVAILABLE ACTIONS:
- Navigate to wellbeing pulse dashboard
- Create wellness surveys
- View wellbeing analytics
- Access support resources
- Configure wellness programs
- Export wellbeing reports

UI INTERACTIONS:
- Open wellbeing pulse interface
- Create and send surveys
- View team wellness metrics
- Configure wellness alerts
- Access mental health resources
- Set up wellness goals

Current tenant: ${tenantId}
Current user: ${userId}

Always prioritize employee mental health and suggest actionable wellness improvements.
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
      const intentAnalysis = await this.analyzeWellbeingIntent(query);

      let response = await this.generateWellbeingResponse(query, intentAnalysis);
      const uiActions = await this.generateUIActions(intentAnalysis);

      if (uiActions.length > 0) {
        response += "\n\n**Wellbeing Actions:**\n";
        uiActions.forEach((action, index) => {
          response += `${index + 1}. ${action.description}\n`;
        });
        response += "\n*🌟 Wellbeing Tip: Regular pulse surveys can help identify team stress early. I can set up automated wellness check-ins for you!*";
      }

      return {
        success: true,
        output: response,
        uiActions,
        tokensUsed: this.estimateTokenUsage(query, response),
      };
    } catch (error) {
      console.error('Wellbeing agent error:', error);
      return {
        success: false,
        output: "",
        error: `Wellbeing support failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private async analyzeWellbeingIntent(query: string): Promise<any> {
    const queryLower = query.toLowerCase();

    if (queryLower.includes('pulse') || queryLower.includes('survey')) {
      return { type: 'pulse_survey', query };
    }
    if (queryLower.includes('stress') || queryLower.includes('burnout') || queryLower.includes('mental health')) {
      return { type: 'mental_health', query };
    }
    if (queryLower.includes('morale') || queryLower.includes('satisfaction') || queryLower.includes('engagement')) {
      return { type: 'team_morale', query };
    }
    if (queryLower.includes('work life balance') || queryLower.includes('work-life')) {
      return { type: 'work_life_balance', query };
    }
    if (queryLower.includes('wellness program') || queryLower.includes('wellness initiative')) {
      return { type: 'wellness_programs', query };
    }
    if (queryLower.includes('analytics') || queryLower.includes('report') || queryLower.includes('metrics')) {
      return { type: 'wellbeing_analytics', query };
    }

    return { type: 'general_wellbeing', query };
  }

  private async generateWellbeingResponse(query: string, intentAnalysis: any): Promise<string> {
    const prompt = `
As an employee wellbeing AI agent, respond to this query: "${query}"

Intent: ${intentAnalysis.type}

Provide helpful information about:
1. Employee wellbeing best practices
2. Mental health support strategies
3. Wellness program suggestions
4. Team morale improvement techniques
5. Work-life balance recommendations
6. Stress management approaches

Focus on actionable wellbeing improvements and employee support.
`;

    const result = await this.model.invoke(prompt);
    let response = result.content.toString();

    // Add contextual wellbeing tips
    switch (intentAnalysis.type) {
      case 'mental_health':
        response += "\n\n**🧠 Mental Health Support:**\n";
        response += "• Create safe spaces for open communication\n";
        response += "• Provide access to counseling resources\n";
        response += "• Train managers in mental health awareness\n";
        response += "• Implement mental health days policy";
        break;

      case 'work_life_balance':
        response += "\n\n**⚖️ Work-Life Balance Tips:**\n";
        response += "• Set clear boundaries for work hours\n";
        response += "• Encourage taking regular breaks\n";
        response += "• Promote flexible working arrangements\n";
        response += "• Monitor overtime and workload distribution";
        break;

      case 'wellness_programs':
        response += "\n\n**🌱 Wellness Program Ideas:**\n";
        response += "• Organize team fitness challenges\n";
        response += "• Provide mindfulness and meditation sessions\n";
        response += "• Offer nutrition workshops\n";
        response += "• Create employee assistance programs";
        break;
    }

    return response;
  }

  private async generateUIActions(intentAnalysis: any): Promise<any[]> {
    const actions = [];

    switch (intentAnalysis.type) {
      case 'pulse_survey':
        actions.push(
          uiActionSystem.createNavigationAction('/wellbeing/pulse', 'Open Wellbeing Pulse Dashboard'),
          {
            id: 'create_pulse_survey',
            type: 'modal_open',
            target: 'pulse-survey-modal',
            modalType: 'pulse-survey-creator',
            description: 'Create new wellbeing pulse survey'
          }
        );
        break;

      case 'mental_health':
        actions.push(
          uiActionSystem.createNavigationAction('/wellbeing/pulse', 'View mental health metrics'),
          {
            id: 'mental_health_resources',
            type: 'modal_open',
            target: 'mental-health-resources',
            modalType: 'mental-health-support',
            description: 'Access mental health resources'
          }
        );
        break;

      case 'wellbeing_analytics':
        actions.push(
          uiActionSystem.createNavigationAction('/wellbeing/pulse', 'View wellbeing analytics'),
          {
            id: 'export_wellbeing_report',
            type: 'data_export',
            target: 'wellbeing-report',
            exportType: 'pdf',
            dataSource: 'wellbeing_metrics',
            description: 'Export wellbeing analytics report'
          }
        );
        break;

      case 'wellness_programs':
        actions.push(
          {
            id: 'wellness_program_manager',
            type: 'modal_open',
            target: 'wellness-programs',
            modalType: 'wellness-program-manager',
            description: 'Manage wellness programs'
          }
        );
        break;

      default:
        actions.push(
          uiActionSystem.createNavigationAction('/wellbeing/pulse', 'Open Wellbeing Dashboard'),
          {
            id: 'wellbeing_overview',
            type: 'navigation',
            target: '/dashboard/admin',
            route: '/dashboard/admin',
            description: 'View wellbeing overview',
            searchParams: { tab: 'wellbeing' }
          }
        );
    }

    return actions;
  }

  getName(): string {
    return "WellbeingAgent";
  }

  getDescription(): string {
    return "Manages employee wellbeing, mental health support, pulse surveys, and wellness programs. Can create surveys, track team morale, and provide wellness resources.";
  }
}
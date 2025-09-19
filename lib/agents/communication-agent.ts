import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class CommunicationAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.2,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are a Communication Agent for a recruitment platform. You manage all communication-related tasks including:

CAPABILITIES:
1. **Message Management**: Send messages to candidates, recruiters, or team members
2. **Email Templates**: Create and manage email templates for various scenarios
3. **Notifications**: Set up automated notifications and alerts
4. **Video Interviews**: Coordinate video interview sessions
5. **Bulk Communications**: Send bulk messages to multiple recipients
6. **Communication Analytics**: Track message open rates, response rates
7. **Integration Management**: Manage email service integrations
8. **Follow-up Automation**: Set up automated follow-up sequences

AVAILABLE ACTIONS:
- Navigate to messages and communication pages
- Compose and send messages
- Create email templates
- Set up automated sequences
- View communication analytics
- Configure notification settings

UI INTERACTIONS:
- Open message composer
- Create email templates
- Configure notification preferences
- Set up automation rules
- View message threads and history
- Export communication reports

Current tenant: ${tenantId}
Current user: ${userId}

Always suggest communication best practices and offer to perform messaging actions directly.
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
      const intentAnalysis = await this.analyzeCommunicationIntent(query);

      let response = await this.generateCommunicationResponse(query, intentAnalysis);
      const uiActions = await this.generateUIActions(intentAnalysis);

      if (uiActions.length > 0) {
        response += "\n\n**Communication Actions:**\n";
        uiActions.forEach((action, index) => {
          response += `${index + 1}. ${action.description}\n`;
        });
        response += "\n*💬 Communication Tip: I can draft messages, set up templates, and configure automated sequences for you! Try: 'Send interview invitation to John'*";
      }

      return {
        success: true,
        output: response,
        uiActions,
        tokensUsed: this.estimateTokenUsage(query, response),
      };
    } catch (error) {
      console.error('Communication agent error:', error);
      return {
        success: false,
        output: "",
        error: `Communication failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private async analyzeCommunicationIntent(query: string): Promise<any> {
    const queryLower = query.toLowerCase();

    if (queryLower.includes('send message') || queryLower.includes('send email')) {
      return { type: 'send_message', query };
    }
    if (queryLower.includes('template') || queryLower.includes('email template')) {
      return { type: 'email_templates', query };
    }
    if (queryLower.includes('notification') || queryLower.includes('alert')) {
      return { type: 'notifications', query };
    }
    if (queryLower.includes('bulk') || queryLower.includes('mass message')) {
      return { type: 'bulk_communication', query };
    }
    if (queryLower.includes('follow up') || queryLower.includes('followup')) {
      return { type: 'follow_up', query };
    }
    if (queryLower.includes('video') || queryLower.includes('interview call')) {
      return { type: 'video_interview', query };
    }
    if (queryLower.includes('analytics') || queryLower.includes('open rate') || queryLower.includes('response rate')) {
      return { type: 'communication_analytics', query };
    }
    if (queryLower.includes('automation') || queryLower.includes('sequence')) {
      return { type: 'automation', query };
    }

    return { type: 'general_communication', query };
  }

  private async generateCommunicationResponse(query: string, intentAnalysis: any): Promise<string> {
    const prompt = `
As a communication AI agent, respond to this query: "${query}"

Intent: ${intentAnalysis.type}

Provide helpful information about:
1. Communication best practices for recruitment
2. Available messaging and email features
3. How to set up effective communication workflows
4. Templates and automation options
5. Analytics and tracking capabilities
6. Integration possibilities

Include specific actionable communication strategies.
`;

    const result = await this.model.invoke(prompt);
    let response = result.content.toString();

    // Add contextual communication tips
    switch (intentAnalysis.type) {
      case 'send_message':
        response += "\n\n**✉️ Message Best Practices:**\n";
        response += "• Personalize subject lines for better open rates\n";
        response += "• Keep messages concise and action-oriented\n";
        response += "• Include clear next steps\n";
        response += "• Use professional but friendly tone";
        break;

      case 'email_templates':
        response += "\n\n**📝 Template Tips:**\n";
        response += "• Create templates for common scenarios (interview invites, rejections, follow-ups)\n";
        response += "• Use merge fields for personalization\n";
        response += "• A/B test subject lines for better performance\n";
        response += "• Include company branding and signatures";
        break;

      case 'automation':
        response += "\n\n**🤖 Automation Ideas:**\n";
        response += "• Set up welcome sequences for new candidates\n";
        response += "• Create follow-up sequences after applications\n";
        response += "• Automate interview reminder sequences\n";
        response += "• Set up re-engagement campaigns";
        break;
    }

    return response;
  }

  private async generateUIActions(intentAnalysis: any): Promise<any[]> {
    const actions = [];

    switch (intentAnalysis.type) {
      case 'send_message':
        actions.push(
          uiActionSystem.createNavigationAction('/recruiter/messages', 'Open messages'),
          {
            id: 'compose_message',
            type: 'modal_open',
            target: 'message-composer',
            modalType: 'message-composer',
            description: 'Open message composer'
          },
          uiActionSystem.createButtonClickAction('[data-action="quick-message"]', 'Quick message with template')
        );
        break;

      case 'email_templates':
        actions.push(
          {
            id: 'email_templates_manager',
            type: 'modal_open',
            target: 'email-templates',
            modalType: 'email-templates',
            description: 'Manage email templates'
          },
          uiActionSystem.createButtonClickAction('[data-action="create-template"]', 'Create new email template')
        );
        break;

      case 'bulk_communication':
        actions.push(
          {
            id: 'bulk_message_composer',
            type: 'modal_open',
            target: 'bulk-message',
            modalType: 'bulk-message-composer',
            description: 'Open bulk message composer'
          },
          uiActionSystem.createNavigationAction('/recruiter/messages', 'Access messaging center')
        );
        break;

      case 'notifications':
        actions.push(
          {
            id: 'notification_settings',
            type: 'modal_open',
            target: 'notification-settings',
            modalType: 'notification-settings',
            description: 'Configure notification settings'
          },
          uiActionSystem.createNavigationAction('/admin/settings', 'System notification settings')
        );
        break;

      case 'video_interview':
        actions.push(
          {
            id: 'setup_video_interview',
            type: 'modal_open',
            target: 'video-interview-setup',
            modalType: 'video-interview',
            description: 'Set up video interview'
          },
          uiActionSystem.createNavigationAction('/scheduling/smart-scheduler', 'Schedule video interview')
        );
        break;

      case 'communication_analytics':
        actions.push(
          uiActionSystem.createNavigationAction('/admin/analytics', 'View communication analytics'),
          {
            id: 'export_comm_report',
            type: 'data_export',
            target: 'communication-report',
            exportType: 'pdf',
            dataSource: 'communication_metrics',
            description: 'Export communication analytics'
          }
        );
        break;

      case 'automation':
        actions.push(
          {
            id: 'automation_builder',
            type: 'modal_open',
            target: 'automation-builder',
            modalType: 'communication-automation',
            description: 'Build communication automation'
          },
          uiActionSystem.createNavigationAction('/admin/settings', 'Configure automation settings')
        );
        break;

      default:
        actions.push(
          uiActionSystem.createNavigationAction('/recruiter/messages', 'Open messages center'),
          {
            id: 'communication_dashboard',
            type: 'navigation',
            target: '/dashboard/recruiter',
            route: '/dashboard/recruiter',
            description: 'View communication dashboard',
            searchParams: { tab: 'communication' }
          }
        );
    }

    return actions;
  }

  getName(): string {
    return "CommunicationAgent";
  }

  getDescription(): string {
    return "Manages all communication tasks including messaging, email templates, notifications, video interviews, and automation. Can compose messages, set up templates, and configure communication workflows.";
  }
}
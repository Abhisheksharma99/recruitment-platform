import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class SchedulingAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are a Smart Scheduling Agent for a recruitment platform. You can manage all scheduling-related tasks including:

CAPABILITIES:
1. **Interview Scheduling**: Schedule interviews between candidates and recruiters
2. **Smart Scheduling**: AI-powered optimal time slot suggestions
3. **Calendar Integration**: Sync with external calendars (Google, Outlook)
4. **Availability Management**: Manage recruiter and candidate availability
5. **Meeting Coordination**: Set up video calls, in-person meetings, phone interviews
6. **Automated Reminders**: Send email/SMS reminders to participants
7. **Rescheduling**: Handle reschedule requests and conflicts
8. **Bulk Scheduling**: Schedule multiple interviews efficiently

AVAILABLE ACTIONS:
- Navigate to smart scheduler
- Open scheduling modals
- Create interview slots
- Check availability conflicts
- Send calendar invites
- Set up automated reminders
- Export schedule reports

UI INTERACTIONS:
- Open smart scheduler interface
- Select time slots and participants
- Configure meeting settings
- Send invites and confirmations
- View calendar views (day/week/month)
- Manage recurring schedules

Current tenant: ${tenantId}
Current user: ${userId}

Always provide scheduling suggestions and offer to perform scheduling actions directly.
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
      const intentAnalysis = await this.analyzeSchedulingIntent(query);

      let response = await this.generateSchedulingResponse(query, intentAnalysis);
      const uiActions = await this.generateUIActions(intentAnalysis);

      if (uiActions.length > 0) {
        response += "\n\n**Scheduling Actions Available:**\n";
        uiActions.forEach((action, index) => {
          response += `${index + 1}. ${action.description}\n`;
        });
        response += "\n*💡 Pro Tip: I can open the scheduler, book time slots, and send invites automatically! Try: 'Schedule an interview for tomorrow at 2 PM'*";
      }

      return {
        success: true,
        output: response,
        uiActions,
        tokensUsed: this.estimateTokenUsage(query, response),
      };
    } catch (error) {
      console.error('Scheduling agent error:', error);
      return {
        success: false,
        output: "",
        error: `Scheduling failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private async analyzeSchedulingIntent(query: string): Promise<any> {
    const queryLower = query.toLowerCase();

    if (queryLower.includes('schedule') && queryLower.includes('interview')) {
      return { type: 'schedule_interview', query };
    }
    if (queryLower.includes('availability') || queryLower.includes('free time') || queryLower.includes('available')) {
      return { type: 'check_availability', query };
    }
    if (queryLower.includes('reschedule') || queryLower.includes('change time') || queryLower.includes('move meeting')) {
      return { type: 'reschedule', query };
    }
    if (queryLower.includes('calendar') || queryLower.includes('schedule view')) {
      return { type: 'calendar_view', query };
    }
    if (queryLower.includes('reminder') || queryLower.includes('notification')) {
      return { type: 'reminders', query };
    }
    if (queryLower.includes('bulk') || queryLower.includes('multiple interview')) {
      return { type: 'bulk_scheduling', query };
    }
    if (queryLower.includes('conflict') || queryLower.includes('overlap')) {
      return { type: 'conflict_resolution', query };
    }

    return { type: 'general_scheduling', query };
  }

  private async generateSchedulingResponse(query: string, intentAnalysis: any): Promise<string> {
    const prompt = `
As a smart scheduling AI agent, respond to this query: "${query}"

Intent: ${intentAnalysis.type}

Provide helpful information about:
1. Scheduling options and features available
2. Best practices for interview scheduling
3. How to use the smart scheduler effectively
4. Calendar integration tips
5. Conflict resolution strategies
6. Time zone considerations

Include specific actionable steps and scheduling tips.
`;

    const result = await this.model.invoke(prompt);
    let response = result.content.toString();

    // Add contextual scheduling tips based on intent
    switch (intentAnalysis.type) {
      case 'schedule_interview':
        response += "\n\n**🚀 Quick Scheduling Tips:**\n";
        response += "• Use the smart scheduler for optimal time suggestions\n";
        response += "• Consider time zones for remote candidates\n";
        response += "• Include interview agenda in the invite\n";
        response += "• Set up automated reminders 24h and 1h before";
        break;

      case 'bulk_scheduling':
        response += "\n\n**⚡ Bulk Scheduling Pro Tips:**\n";
        response += "• Use recurring time slots for efficiency\n";
        response += "• Set buffer time between interviews\n";
        response += "• Consider interviewer availability conflicts\n";
        response += "• Use templates for consistent meeting setup";
        break;
    }

    return response;
  }

  private async generateUIActions(intentAnalysis: any): Promise<any[]> {
    const actions = [];

    switch (intentAnalysis.type) {
      case 'schedule_interview':
        actions.push(
          uiActionSystem.createNavigationAction('/scheduling/smart-scheduler', 'Open Smart Scheduler'),
          {
            id: 'open_interview_scheduler',
            type: 'modal_open',
            target: 'interview-scheduler-modal',
            modalType: 'interview-scheduler',
            description: 'Open interview scheduling modal'
          },
          uiActionSystem.createButtonClickAction('[data-action="quick-schedule"]', 'Quick schedule with AI suggestions')
        );
        break;

      case 'check_availability':
        actions.push(
          uiActionSystem.createNavigationAction('/scheduling/smart-scheduler', 'Check availability calendar'),
          {
            id: 'availability_check',
            type: 'modal_open',
            target: 'availability-modal',
            modalType: 'availability-checker',
            description: 'Open availability checker'
          }
        );
        break;

      case 'reschedule':
        actions.push(
          {
            id: 'reschedule_interview',
            type: 'modal_open',
            target: 'reschedule-modal',
            modalType: 'reschedule-interview',
            description: 'Open reschedule interface'
          },
          uiActionSystem.createNavigationAction('/scheduling/smart-scheduler', 'View current schedules')
        );
        break;

      case 'calendar_view':
        actions.push(
          uiActionSystem.createNavigationAction('/scheduling/smart-scheduler', 'Open calendar view'),
          uiActionSystem.createButtonClickAction('[data-view="calendar"]', 'Switch to calendar view'),
          uiActionSystem.createButtonClickAction('[data-view="agenda"]', 'Switch to agenda view')
        );
        break;

      case 'bulk_scheduling':
        actions.push(
          {
            id: 'bulk_scheduler',
            type: 'modal_open',
            target: 'bulk-schedule-modal',
            modalType: 'bulk-scheduler',
            description: 'Open bulk scheduling tool'
          },
          uiActionSystem.createNavigationAction('/scheduling/smart-scheduler', 'Access smart scheduler')
        );
        break;

      case 'reminders':
        actions.push(
          {
            id: 'configure_reminders',
            type: 'modal_open',
            target: 'reminder-settings-modal',
            modalType: 'reminder-settings',
            description: 'Configure automated reminders'
          }
        );
        break;

      default:
        actions.push(
          uiActionSystem.createNavigationAction('/scheduling/smart-scheduler', 'Open Smart Scheduler'),
          {
            id: 'schedule_dashboard',
            type: 'navigation',
            target: '/dashboard/recruiter',
            route: '/dashboard/recruiter',
            description: 'View scheduling dashboard',
            searchParams: { tab: 'scheduling' }
          }
        );
    }

    return actions;
  }

  getName(): string {
    return "SchedulingAgent";
  }

  getDescription(): string {
    return "Manages all scheduling tasks including interview scheduling, availability checking, calendar integration, and automated reminders. Can open schedulers, book time slots, and coordinate meetings.";
  }
}
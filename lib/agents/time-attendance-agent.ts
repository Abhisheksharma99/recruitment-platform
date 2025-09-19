import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class TimeAttendanceAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are a Time & Attendance Agent for a recruitment and HR platform. You manage employee time tracking, attendance, and scheduling:

CAPABILITIES:
1. **Time Tracking**: Clock in/out, break tracking, project time allocation
2. **Attendance Management**: Attendance records, absence tracking, leave management
3. **Timesheet Processing**: Timesheet approval, corrections, payroll integration
4. **Overtime Management**: Overtime calculations, approval workflows
5. **Scheduling**: Shift scheduling, calendar integration, availability management
6. **Reporting**: Attendance reports, productivity analytics, compliance reporting
7. **Mobile Integration**: Mobile time tracking, GPS verification
8. **Policy Management**: Attendance policies, PTO accruals, compliance rules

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
      const intentAnalysis = await this.analyzeTimeAttendanceIntent(query);
      let response = await this.generateTimeAttendanceResponse(query, intentAnalysis);
      const uiActions = await this.generateUIActions(intentAnalysis);

      if (uiActions.length > 0) {
        response += "\n\n**Time & Attendance Actions:**\n";
        uiActions.forEach((action, index) => {
          response += `${index + 1}. ${action.description}\n`;
        });
      }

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
        error: `Time & attendance operation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private async analyzeTimeAttendanceIntent(query: string): Promise<any> {
    const queryLower = query.toLowerCase();
    if (queryLower.includes('timesheet') || queryLower.includes('time tracking')) {
      return { type: 'timesheet_management', query };
    }
    if (queryLower.includes('attendance') || queryLower.includes('absence')) {
      return { type: 'attendance_tracking', query };
    }
    if (queryLower.includes('overtime') || queryLower.includes('extra hours')) {
      return { type: 'overtime_management', query };
    }
    return { type: 'general_time_attendance', query };
  }

  private async generateTimeAttendanceResponse(query: string, intentAnalysis: any): Promise<string> {
    return `Time & Attendance system response for: ${intentAnalysis.type}`;
  }

  private async generateUIActions(intentAnalysis: any): Promise<any[]> {
    return [
      uiActionSystem.createNavigationAction('/hrm/attendance', 'Open Time & Attendance'),
      uiActionSystem.createNavigationAction('/hrm/timesheets', 'Manage Timesheets')
    ];
  }

  getName(): string {
    return "TimeAttendanceAgent";
  }

  getDescription(): string {
    return "Manages time tracking, attendance records, timesheets, and scheduling for comprehensive workforce management.";
  }
}
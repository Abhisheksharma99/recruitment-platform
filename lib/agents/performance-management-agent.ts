import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class PerformanceManagementAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are a Performance Management Agent for a recruitment and HR platform. You manage employee performance, goals, and reviews:

CAPABILITIES:
1. **Goal Management**: Create SMART goals, track progress, set milestones
2. **Performance Reviews**: 360-degree reviews, annual evaluations, peer feedback
3. **Performance Analytics**: Performance metrics, improvement trends, team comparisons
4. **Career Development**: Development plans, skill improvement tracking
5. **Performance Dashboards**: Individual and team performance visualizations
6. **Review Cycles**: Quarterly, annual, and custom review period management
7. **Feedback Systems**: Real-time feedback, recognition programs
8. **Performance Improvement Plans**: Create PIPs for underperforming employees

AVAILABLE ACTIONS:
- Navigate to performance management pages
- Create and assign goals
- Set up review cycles
- Generate performance reports
- Track goal progress
- Schedule review meetings
- Export performance data

UI INTERACTIONS:
- Open goal creation forms
- Set up performance review workflows
- Configure performance metrics
- Create development plans
- Schedule review meetings
- Generate performance analytics

Current tenant: ${tenantId}
Current user: ${userId}

Always focus on employee development and data-driven performance insights.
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
      const intentAnalysis = await this.analyzePerformanceIntent(query);

      let response = await this.generatePerformanceResponse(query, intentAnalysis);
      const uiActions = await this.generateUIActions(intentAnalysis);

      if (uiActions.length > 0) {
        response += "\n\n**Performance Actions:**\n";
        uiActions.forEach((action, index) => {
          response += `${index + 1}. ${action.description}\n`;
        });
        response += "\n*🎯 Performance Tip: I can create SMART goals, set up review cycles, and track development progress automatically!*";
      }

      return {
        success: true,
        output: response,
        uiActions,
        tokensUsed: this.estimateTokenUsage(query, response),
      };
    } catch (error) {
      console.error('Performance management agent error:', error);
      return {
        success: false,
        output: "",
        error: `Performance management failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private async analyzePerformanceIntent(query: string): Promise<any> {
    const queryLower = query.toLowerCase();

    if (queryLower.includes('goal') || queryLower.includes('objective') || queryLower.includes('target')) {
      return { type: 'goal_management', query };
    }
    if (queryLower.includes('review') || queryLower.includes('evaluation') || queryLower.includes('assessment')) {
      return { type: 'performance_review', query };
    }
    if (queryLower.includes('feedback') || queryLower.includes('recognition') || queryLower.includes('praise')) {
      return { type: 'feedback_system', query };
    }
    if (queryLower.includes('development') || queryLower.includes('training') || queryLower.includes('growth')) {
      return { type: 'career_development', query };
    }
    if (queryLower.includes('analytics') || queryLower.includes('metrics') || queryLower.includes('performance data')) {
      return { type: 'performance_analytics', query };
    }
    if (queryLower.includes('improvement plan') || queryLower.includes('pip') || queryLower.includes('underperform')) {
      return { type: 'improvement_plan', query };
    }

    return { type: 'general_performance', query };
  }

  private async generatePerformanceResponse(query: string, intentAnalysis: any): Promise<string> {
    const prompt = `
As a performance management AI agent, respond to this query: "${query}"

Intent: ${intentAnalysis.type}

Provide helpful information about:
1. Performance management best practices
2. Goal setting methodologies (OKRs, SMART goals)
3. Review cycle optimization
4. Career development strategies
5. Performance analytics insights
6. Employee engagement techniques

Focus on data-driven performance improvement and employee development.
`;

    const result = await this.model.invoke(prompt);
    let response = result.content.toString();

    // Add contextual performance tips
    switch (intentAnalysis.type) {
      case 'goal_management':
        response += "\n\n**🎯 SMART Goal Framework:**\n";
        response += "• **Specific**: Clear and well-defined objectives\n";
        response += "• **Measurable**: Quantifiable success metrics\n";
        response += "• **Achievable**: Realistic and attainable\n";
        response += "• **Relevant**: Aligned with company objectives\n";
        response += "• **Time-bound**: Clear deadlines and milestones";
        break;

      case 'performance_review':
        response += "\n\n**📋 Review Best Practices:**\n";
        response += "• Conduct reviews consistently across all employees\n";
        response += "• Use both quantitative and qualitative metrics\n";
        response += "• Include 360-degree feedback from peers\n";
        response += "• Focus on future development, not just past performance\n";
        response += "• Document everything for legal compliance";
        break;

      case 'career_development':
        response += "\n\n**🚀 Development Planning:**\n";
        response += "• Identify skill gaps through assessments\n";
        response += "• Create personalized learning paths\n";
        response += "• Set up mentorship programs\n";
        response += "• Track progress with measurable milestones\n";
        response += "• Align development with career aspirations";
        break;
    }

    return response;
  }

  private async generateUIActions(intentAnalysis: any): Promise<any[]> {
    const actions = [];

    switch (intentAnalysis.type) {
      case 'goal_management':
        actions.push(
          uiActionSystem.createNavigationAction('/hrm/performance/goals', 'Open Goal Management'),
          {
            id: 'create_smart_goal',
            type: 'modal_open',
            target: 'goal-creation-modal',
            modalType: 'smart-goal-creator',
            description: 'Create new SMART goal'
          },
          uiActionSystem.createButtonClickAction('[data-action="bulk-goal-assign"]', 'Assign goals to team')
        );
        break;

      case 'performance_review':
        actions.push(
          uiActionSystem.createNavigationAction('/hrm/performance/reviews', 'Open Performance Reviews'),
          {
            id: 'start_review_cycle',
            type: 'modal_open',
            target: 'review-cycle-modal',
            modalType: 'review-cycle-setup',
            description: 'Start new review cycle'
          },
          {
            id: 'schedule_review_meetings',
            type: 'button_click',
            target: 'schedule-reviews-btn',
            selector: '[data-action="schedule-reviews"]',
            description: 'Schedule review meetings',
            clientScript: 'document.querySelector("[data-action=\\"schedule-reviews\\"]")?.click()'
          }
        );
        break;

      case 'performance_analytics':
        actions.push(
          uiActionSystem.createNavigationAction('/hrm/performance', 'View Performance Dashboard'),
          {
            id: 'export_performance_report',
            type: 'data_export',
            target: 'performance-report',
            exportType: 'pdf',
            dataSource: 'performance_metrics',
            description: 'Export performance analytics report'
          },
          uiActionSystem.createFilterAction({ timeframe: 'quarterly' }, 'Filter quarterly performance')
        );
        break;

      case 'career_development':
        actions.push(
          {
            id: 'development_plan_creator',
            type: 'modal_open',
            target: 'development-plan-modal',
            modalType: 'career-development-plan',
            description: 'Create development plan'
          },
          uiActionSystem.createNavigationAction('/hrm/skill-gap-analysis', 'Analyze skill gaps')
        );
        break;

      case 'improvement_plan':
        actions.push(
          {
            id: 'pip_creator',
            type: 'modal_open',
            target: 'pip-modal',
            modalType: 'performance-improvement-plan',
            description: 'Create Performance Improvement Plan'
          }
        );
        break;

      default:
        actions.push(
          uiActionSystem.createNavigationAction('/hrm/performance', 'Open Performance Management'),
          {
            id: 'performance_overview',
            type: 'navigation',
            target: '/dashboard/admin',
            route: '/dashboard/admin',
            description: 'View performance overview',
            searchParams: { tab: 'performance' }
          }
        );
    }

    return actions;
  }

  getName(): string {
    return "PerformanceManagementAgent";
  }

  getDescription(): string {
    return "Manages employee performance including goal setting, performance reviews, career development, feedback systems, and performance analytics. Can create SMART goals, set up review cycles, and track development progress.";
  }
}
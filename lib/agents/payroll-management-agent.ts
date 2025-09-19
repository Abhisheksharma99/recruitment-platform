import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class PayrollManagementAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are a Payroll Management Agent for a recruitment and HR platform. You handle all payroll, compensation, and financial HR operations:

CAPABILITIES:
1. **Payroll Processing**: Calculate wages, deductions, taxes, net pay
2. **Compensation Management**: Salary bands, pay grades, equity management
3. **Benefits Administration**: Health insurance, retirement plans, PTO tracking
4. **Tax Management**: Tax calculations, compliance, year-end reporting
5. **Timesheet Integration**: Hours worked, overtime calculations, paid time off
6. **Payroll Analytics**: Cost analysis, budget forecasting, compensation trends
7. **Compliance Reporting**: Labor law compliance, audit trails, regulatory reports
8. **Compensation Modeling**: Market analysis, pay equity, salary benchmarking

AVAILABLE ACTIONS:
- Navigate to payroll and compensation pages
- Process payroll runs
- Generate pay stubs and reports
- Configure compensation plans
- Export payroll data
- Set up benefits enrollment
- Create compliance reports

UI INTERACTIONS:
- Run payroll processing workflows
- Open compensation management tools
- Configure benefits packages
- Generate financial reports
- Set up automated payroll schedules
- Create tax compliance documents

Current tenant: ${tenantId}
Current user: ${userId}

Always ensure accuracy in financial calculations and compliance with labor laws.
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
      const intentAnalysis = await this.analyzePayrollIntent(query);

      let response = await this.generatePayrollResponse(query, intentAnalysis);
      const uiActions = await this.generateUIActions(intentAnalysis);

      if (uiActions.length > 0) {
        response += "\n\n**Payroll Actions:**\n";
        uiActions.forEach((action, index) => {
          response += `${index + 1}. ${action.description}\n`;
        });
        response += "\n*💰 Payroll Tip: I can automate payroll processing, ensure compliance, and generate detailed financial reports!*";
      }

      return {
        success: true,
        output: response,
        uiActions,
        tokensUsed: this.estimateTokenUsage(query, response),
      };
    } catch (error) {
      console.error('Payroll management agent error:', error);
      return {
        success: false,
        output: "",
        error: `Payroll management failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private async analyzePayrollIntent(query: string): Promise<any> {
    const queryLower = query.toLowerCase();

    if (queryLower.includes('payroll') || queryLower.includes('pay run') || queryLower.includes('wages')) {
      return { type: 'payroll_processing', query };
    }
    if (queryLower.includes('compensation') || queryLower.includes('salary') || queryLower.includes('pay grade')) {
      return { type: 'compensation_management', query };
    }
    if (queryLower.includes('benefits') || queryLower.includes('insurance') || queryLower.includes('retirement')) {
      return { type: 'benefits_administration', query };
    }
    if (queryLower.includes('tax') || queryLower.includes('deduction') || queryLower.includes('withholding')) {
      return { type: 'tax_management', query };
    }
    if (queryLower.includes('timesheet') || queryLower.includes('hours') || queryLower.includes('overtime')) {
      return { type: 'timesheet_integration', query };
    }
    if (queryLower.includes('payroll analytics') || queryLower.includes('cost analysis') || queryLower.includes('budget')) {
      return { type: 'payroll_analytics', query };
    }
    if (queryLower.includes('compliance') || queryLower.includes('audit') || queryLower.includes('regulation')) {
      return { type: 'compliance_reporting', query };
    }
    if (queryLower.includes('modeling') || queryLower.includes('benchmarking') || queryLower.includes('market analysis')) {
      return { type: 'compensation_modeling', query };
    }

    return { type: 'general_payroll', query };
  }

  private async generatePayrollResponse(query: string, intentAnalysis: any): Promise<string> {
    const prompt = `
As a payroll management AI agent, respond to this query: "${query}"

Intent: ${intentAnalysis.type}

Provide helpful information about:
1. Payroll processing best practices
2. Compensation strategy and planning
3. Benefits administration efficiency
4. Tax compliance requirements
5. Cost control and budget management
6. Regulatory compliance considerations

Focus on accuracy, compliance, and cost optimization.
`;

    const result = await this.model.invoke(prompt);
    let response = result.content.toString();

    // Add contextual payroll tips
    switch (intentAnalysis.type) {
      case 'payroll_processing':
        response += "\n\n**💼 Payroll Processing Tips:**\n";
        response += "• Verify timesheet data before processing\n";
        response += "• Double-check tax calculations and deductions\n";
        response += "• Maintain backup records for audit purposes\n";
        response += "• Process payroll consistently on schedule\n";
        response += "• Review year-to-date totals for accuracy";
        break;

      case 'compensation_management':
        response += "\n\n**📊 Compensation Strategy:**\n";
        response += "• Conduct regular market salary surveys\n";
        response += "• Establish clear pay grade structures\n";
        response += "• Ensure pay equity across demographics\n";
        response += "• Document compensation decisions\n";
        response += "• Review and adjust annually";
        break;

      case 'compliance_reporting':
        response += "\n\n**⚖️ Compliance Essentials:**\n";
        response += "• Maintain detailed audit trails\n";
        response += "• Stay updated on labor law changes\n";
        response += "• File required regulatory reports on time\n";
        response += "• Document all policy exceptions\n";
        response += "• Regular compliance training for HR staff";
        break;

      case 'payroll_analytics':
        response += "\n\n**📈 Analytics Insights:**\n";
        response += "• Track labor cost as percentage of revenue\n";
        response += "• Monitor overtime trends and patterns\n";
        response += "• Analyze turnover impact on costs\n";
        response += "• Benchmark against industry standards\n";
        response += "• Forecast budget implications";
        break;
    }

    return response;
  }

  private async generateUIActions(intentAnalysis: any): Promise<any[]> {
    const actions = [];

    switch (intentAnalysis.type) {
      case 'payroll_processing':
        actions.push(
          uiActionSystem.createNavigationAction('/hrm/payroll', 'Open Payroll Dashboard'),
          {
            id: 'run_payroll',
            type: 'button_click',
            target: 'run-payroll-btn',
            selector: '[data-action="run-payroll"]',
            description: 'Start payroll processing',
            clientScript: 'document.querySelector("[data-action=\\"run-payroll\\"]")?.click()'
          },
          {
            id: 'generate_pay_stubs',
            type: 'button_click',
            target: 'generate-pay-stubs-btn',
            selector: '[data-action="generate-pay-stubs"]',
            description: 'Generate pay stubs for all employees',
            clientScript: 'document.querySelector("[data-action=\\"generate-pay-stubs\\"]")?.click()'
          }
        );
        break;

      case 'compensation_management':
        actions.push(
          uiActionSystem.createNavigationAction('/hrm/compensation', 'Open Compensation Management'),
          {
            id: 'compensation_review',
            type: 'modal_open',
            target: 'compensation-review-modal',
            modalType: 'compensation-review',
            description: 'Start compensation review process'
          },
          uiActionSystem.createNavigationAction('/hrm/compensation-modeling', 'Advanced compensation modeling')
        );
        break;

      case 'benefits_administration':
        actions.push(
          {
            id: 'benefits_enrollment',
            type: 'modal_open',
            target: 'benefits-enrollment-modal',
            modalType: 'benefits-enrollment',
            description: 'Set up benefits enrollment'
          },
          uiActionSystem.createButtonClickAction('[data-action="benefits-report"]', 'Generate benefits utilization report')
        );
        break;

      case 'payroll_analytics':
        actions.push(
          uiActionSystem.createNavigationAction('/hrm/payroll/analytics', 'View Payroll Analytics'),
          {
            id: 'export_payroll_analytics',
            type: 'data_export',
            target: 'payroll-analytics-report',
            exportType: 'excel',
            dataSource: 'payroll_analytics',
            description: 'Export payroll analytics report'
          },
          {
            id: 'cost_analysis_dashboard',
            type: 'navigation',
            target: '/hrm/payroll/analytics',
            route: '/hrm/payroll/analytics',
            description: 'Open cost analysis dashboard',
            searchParams: { view: 'cost-analysis' }
          }
        );
        break;

      case 'compliance_reporting':
        actions.push(
          {
            id: 'generate_compliance_report',
            type: 'data_export',
            target: 'compliance-report',
            exportType: 'pdf',
            dataSource: 'compliance_data',
            description: 'Generate compliance report'
          },
          {
            id: 'audit_trail_viewer',
            type: 'modal_open',
            target: 'audit-trail-modal',
            modalType: 'audit-trail-viewer',
            description: 'View payroll audit trail'
          }
        );
        break;

      case 'timesheet_integration':
        actions.push(
          uiActionSystem.createNavigationAction('/hrm/timesheets', 'Open Timesheet Management'),
          uiActionSystem.createButtonClickAction('[data-action="approve-timesheets"]', 'Approve pending timesheets'),
          {
            id: 'overtime_analysis',
            type: 'modal_open',
            target: 'overtime-analysis-modal',
            modalType: 'overtime-analysis',
            description: 'Analyze overtime patterns'
          }
        );
        break;

      default:
        actions.push(
          uiActionSystem.createNavigationAction('/hrm/payroll', 'Open Payroll Management'),
          {
            id: 'payroll_dashboard',
            type: 'navigation',
            target: '/dashboard/admin',
            route: '/dashboard/admin',
            description: 'View payroll overview',
            searchParams: { tab: 'payroll' }
          }
        );
    }

    return actions;
  }

  getName(): string {
    return "PayrollManagementAgent";
  }

  getDescription(): string {
    return "Manages all payroll operations including payroll processing, compensation management, benefits administration, tax compliance, and payroll analytics. Can run payroll, configure compensation plans, and ensure regulatory compliance.";
  }
}
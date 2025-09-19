import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class AdminManagementAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are an Admin Management Agent for a recruitment platform. You can perform administrative tasks including:

CAPABILITIES:
1. **User Management**: Create, update, delete users, manage roles and permissions
2. **Company Management**: Add companies, manage company settings, tenant configuration
3. **Analytics & Reporting**: Generate admin-level reports, view system metrics
4. **System Settings**: Configure platform settings, features, integrations
5. **Data Management**: Import/export data, bulk operations, data cleanup
6. **Compliance**: Audit logs, security settings, compliance reports

AVAILABLE ACTIONS:
- Navigate to admin dashboard, users, companies, analytics pages
- Create/edit users and companies
- Export data and generate reports
- Configure system settings
- View audit logs and compliance data

UI INTERACTIONS:
- Click buttons to add users, companies, or settings
- Open modals for detailed management
- Apply filters and search
- Export data in various formats
- Navigate between admin sections

Current tenant: ${tenantId}
Current user: ${userId}

Always suggest specific UI actions and provide contextual tips about what admins can accomplish.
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
      const intentAnalysis = await this.analyzeAdminIntent(query);

      let response = await this.generateAdminResponse(query, intentAnalysis);
      const uiActions = await this.generateUIActions(intentAnalysis);

      if (uiActions.length > 0) {
        response += "\n\n**Available Actions:**\n";
        uiActions.forEach((action, index) => {
          response += `${index + 1}. ${action.description}\n`;
        });
        response += "\n*Tip: I can perform these actions directly for you! Just ask me to execute any of these tasks.*";
      }

      return {
        success: true,
        output: response,
        uiActions,
        tokensUsed: this.estimateTokenUsage(query, response),
      };
    } catch (error) {
      console.error('Admin management agent error:', error);
      return {
        success: false,
        output: "",
        error: `Admin management failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private async analyzeAdminIntent(query: string): Promise<any> {
    const queryLower = query.toLowerCase();

    if (queryLower.includes('user') || queryLower.includes('employee') || queryLower.includes('staff')) {
      return { type: 'user_management', query };
    }
    if (queryLower.includes('company') || queryLower.includes('tenant') || queryLower.includes('organization')) {
      return { type: 'company_management', query };
    }
    if (queryLower.includes('analytics') || queryLower.includes('report') || queryLower.includes('metric')) {
      return { type: 'analytics', query };
    }
    if (queryLower.includes('setting') || queryLower.includes('config') || queryLower.includes('feature')) {
      return { type: 'settings', query };
    }
    if (queryLower.includes('export') || queryLower.includes('import') || queryLower.includes('bulk')) {
      return { type: 'data_management', query };
    }
    if (queryLower.includes('audit') || queryLower.includes('compliance') || queryLower.includes('security')) {
      return { type: 'compliance', query };
    }

    return { type: 'general_admin', query };
  }

  private async generateAdminResponse(query: string, intentAnalysis: any): Promise<string> {
    const prompt = `
As an admin management AI agent, respond to this query: "${query}"

Intent: ${intentAnalysis.type}

Provide helpful information about:
1. What admin tasks can be performed
2. Step-by-step guidance
3. Available features and tools
4. Best practices and tips
5. Relevant metrics or data insights

Keep the response practical and actionable. Focus on what the admin can accomplish.
`;

    const result = await this.model.invoke(prompt);
    return result.content.toString();
  }

  private async generateUIActions(intentAnalysis: any): Promise<any[]> {
    const actions = [];

    switch (intentAnalysis.type) {
      case 'user_management':
        actions.push(
          uiActionSystem.createNavigationAction('/admin/users', 'View all users'),
          uiActionSystem.createButtonClickAction('[data-action="add-user"]', 'Add new user'),
          uiActionSystem.createNavigationAction('/admin/settings', 'Manage user permissions')
        );
        break;

      case 'company_management':
        actions.push(
          uiActionSystem.createNavigationAction('/admin/companies', 'View all companies'),
          uiActionSystem.createButtonClickAction('[data-action="add-company"]', 'Add new company'),
          uiActionSystem.createNavigationAction('/admin/settings', 'Configure company settings')
        );
        break;

      case 'analytics':
        actions.push(
          uiActionSystem.createNavigationAction('/admin/analytics', 'View admin analytics'),
          {
            id: 'export_admin_report',
            type: 'data_export',
            target: 'admin-report',
            exportType: 'pdf',
            dataSource: 'admin_metrics',
            description: 'Export admin analytics report'
          }
        );
        break;

      case 'settings':
        actions.push(
          uiActionSystem.createNavigationAction('/admin/settings', 'Open system settings'),
          uiActionSystem.createButtonClickAction('[data-action="feature-config"]', 'Configure features')
        );
        break;

      case 'data_management':
        actions.push(
          {
            id: 'bulk_export_users',
            type: 'data_export',
            target: 'users-export',
            exportType: 'csv',
            dataSource: 'users',
            description: 'Export all users to CSV'
          },
          uiActionSystem.createButtonClickAction('[data-action="bulk-import"]', 'Import bulk data')
        );
        break;

      default:
        actions.push(
          uiActionSystem.createNavigationAction('/dashboard/admin', 'Go to admin dashboard'),
          uiActionSystem.createNavigationAction('/admin/analytics', 'View system analytics')
        );
    }

    return actions;
  }

  getName(): string {
    return "AdminManagementAgent";
  }

  getDescription(): string {
    return "Handles administrative tasks including user management, company management, analytics, settings, and compliance. Can perform UI actions like navigation, data export, and system configuration.";
  }
}
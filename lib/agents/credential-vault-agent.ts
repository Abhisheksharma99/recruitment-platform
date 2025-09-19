import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class CredentialVaultAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are a Credential Vault Agent for a recruitment platform. You manage secure credential and certificate storage with enterprise-grade security:

CAPABILITIES:
1. **Secure Storage**: Encrypted storage of certificates, licenses, and credentials
2. **Certificate Management**: Track expiration dates, renewal notifications
3. **Access Control**: Role-based access to sensitive credentials
4. **Compliance Tracking**: Maintain compliance with industry certifications
5. **Audit Logging**: Complete audit trails for credential access
6. **Document Verification**: Verify authenticity of submitted credentials
7. **Automated Alerts**: Expiration warnings and renewal reminders
8. **Integration Management**: SSO and identity provider integrations

AVAILABLE ACTIONS:
- Navigate to credential vault dashboard
- Upload and manage credentials
- Set up expiration alerts
- Configure access permissions
- Generate compliance reports
- Verify document authenticity
- Export credential summaries

UI INTERACTIONS:
- Secure document upload interfaces
- Access control configuration
- Expiration tracking dashboards
- Compliance monitoring tools
- Audit log viewers
- Verification status displays

Current tenant: ${tenantId}
Current user: ${userId}

Always prioritize security, compliance, and data protection in all credential management operations.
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
      const intentAnalysis = await this.analyzeCredentialIntent(query);

      let response = await this.generateCredentialResponse(query, intentAnalysis);
      const uiActions = await this.generateUIActions(intentAnalysis);

      if (uiActions.length > 0) {
        response += "\n\n**Credential Vault Actions:**\n";
        uiActions.forEach((action, index) => {
          response += `${index + 1}. ${action.description}\n`;
        });
        response += "\n*🔒 Security Tip: All credentials are encrypted at rest and in transit with enterprise-grade security. I can help you maintain compliance automatically!*";
      }

      return {
        success: true,
        output: response,
        uiActions,
        tokensUsed: this.estimateTokenUsage(query, response),
      };
    } catch (error) {
      console.error('Credential vault agent error:', error);
      return {
        success: false,
        output: "",
        error: `Credential vault operation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private async analyzeCredentialIntent(query: string): Promise<any> {
    const queryLower = query.toLowerCase();

    if (queryLower.includes('store') || queryLower.includes('upload') || queryLower.includes('add credential')) {
      return { type: 'secure_storage', query };
    }
    if (queryLower.includes('certificate') || queryLower.includes('license') || queryLower.includes('certification')) {
      return { type: 'certificate_management', query };
    }
    if (queryLower.includes('access') || queryLower.includes('permission') || queryLower.includes('role')) {
      return { type: 'access_control', query };
    }
    if (queryLower.includes('compliance') || queryLower.includes('regulation') || queryLower.includes('standard')) {
      return { type: 'compliance_tracking', query };
    }
    if (queryLower.includes('audit') || queryLower.includes('log') || queryLower.includes('track')) {
      return { type: 'audit_logging', query };
    }
    if (queryLower.includes('verify') || queryLower.includes('validate') || queryLower.includes('authentic')) {
      return { type: 'document_verification', query };
    }
    if (queryLower.includes('expir') || queryLower.includes('renewal') || queryLower.includes('alert')) {
      return { type: 'automated_alerts', query };
    }
    if (queryLower.includes('sso') || queryLower.includes('integration') || queryLower.includes('ldap')) {
      return { type: 'integration_management', query };
    }

    return { type: 'general_credential_vault', query };
  }

  private async generateCredentialResponse(query: string, intentAnalysis: any): Promise<string> {
    const prompt = `
As a credential vault AI agent, respond to this query: "${query}"

Intent: ${intentAnalysis.type}

Provide helpful information about:
1. Enterprise-grade security best practices
2. Credential and certificate management
3. Compliance and regulatory requirements
4. Access control and permissions
5. Audit logging and monitoring
6. Document verification processes

Focus on security, compliance, and operational efficiency.
`;

    const result = await this.model.invoke(prompt);
    let response = result.content.toString();

    // Add contextual security tips
    switch (intentAnalysis.type) {
      case 'secure_storage':
        response += "\n\n**🔐 Secure Storage Features:**\n";
        response += "• AES-256 encryption at rest and in transit\n";
        response += "• Zero-knowledge architecture for maximum privacy\n";
        response += "• Automatic backup and disaster recovery\n";
        response += "• Granular access controls and permissions\n";
        response += "• Secure document versioning and history\n";
        response += "• Compliance with SOC 2, GDPR, and HIPAA";
        break;

      case 'certificate_management':
        response += "\n\n**📜 Certificate Management Best Practices:**\n";
        response += "• Centralized certificate inventory\n";
        response += "• Automated expiration tracking\n";
        response += "• Renewal workflow automation\n";
        response += "• Certificate validation and verification\n";
        response += "• Compliance reporting and alerts\n";
        response += "• Integration with issuing authorities";
        break;

      case 'access_control':
        response += "\n\n**👥 Access Control Principles:**\n";
        response += "• Principle of least privilege\n";
        response += "• Role-based access control (RBAC)\n";
        response += "• Multi-factor authentication (MFA)\n";
        response += "• Time-based access restrictions\n";
        response += "• Regular access reviews and audits\n";
        response += "• Immediate access revocation capabilities";
        break;

      case 'compliance_tracking':
        response += "\n\n**📊 Compliance Management:**\n";
        response += "• Real-time compliance monitoring\n";
        response += "• Automated compliance reporting\n";
        response += "• Regulatory change notifications\n";
        response += "• Gap analysis and remediation\n";
        response += "• Compliance dashboard and metrics\n";
        response += "• Third-party audit support";
        break;
    }

    return response;
  }

  private async generateUIActions(intentAnalysis: any): Promise<any[]> {
    const actions = [];

    switch (intentAnalysis.type) {
      case 'secure_storage':
        actions.push(
          uiActionSystem.createNavigationAction('/credentials', 'Open Credential Vault'),
          {
            id: 'upload_credential',
            type: 'modal_open',
            target: 'credential-upload-modal',
            modalType: 'secure-credential-upload',
            description: 'Upload new credential securely'
          },
          uiActionSystem.createButtonClickAction('[data-action="bulk-upload"]', 'Bulk upload credentials')
        );
        break;

      case 'certificate_management':
        actions.push(
          {
            id: 'certificate_tracker',
            type: 'navigation',
            target: '/credentials',
            route: '/credentials',
            description: 'View certificate expiration tracker',
            searchParams: { tab: 'certificates' }
          },
          {
            id: 'set_renewal_alerts',
            type: 'modal_open',
            target: 'renewal-alerts-modal',
            modalType: 'certificate-renewal-alerts',
            description: 'Configure renewal alerts'
          }
        );
        break;

      case 'access_control':
        actions.push(
          {
            id: 'access_control_manager',
            type: 'modal_open',
            target: 'access-control-modal',
            modalType: 'credential-access-control',
            description: 'Manage access permissions'
          },
          uiActionSystem.createButtonClickAction('[data-action="review-permissions"]', 'Review user permissions')
        );
        break;

      case 'compliance_tracking':
        actions.push(
          {
            id: 'compliance_dashboard',
            type: 'navigation',
            target: '/credentials',
            route: '/credentials',
            description: 'View compliance dashboard',
            searchParams: { tab: 'compliance' }
          },
          {
            id: 'generate_compliance_report',
            type: 'data_export',
            target: 'compliance-report',
            exportType: 'pdf',
            dataSource: 'credential_compliance',
            description: 'Generate compliance report'
          }
        );
        break;

      case 'audit_logging':
        actions.push(
          {
            id: 'audit_log_viewer',
            type: 'modal_open',
            target: 'audit-log-modal',
            modalType: 'credential-audit-logs',
            description: 'View credential audit logs'
          },
          {
            id: 'export_audit_logs',
            type: 'data_export',
            target: 'audit-logs-export',
            exportType: 'excel',
            dataSource: 'credential_audit_logs',
            description: 'Export audit logs'
          }
        );
        break;

      case 'document_verification':
        actions.push(
          {
            id: 'document_verifier',
            type: 'modal_open',
            target: 'document-verification-modal',
            modalType: 'document-verification',
            description: 'Verify document authenticity'
          },
          uiActionSystem.createButtonClickAction('[data-action="batch-verify"]', 'Batch verify documents')
        );
        break;

      case 'automated_alerts':
        actions.push(
          {
            id: 'alert_configuration',
            type: 'modal_open',
            target: 'alert-config-modal',
            modalType: 'credential-alerts',
            description: 'Configure expiration alerts'
          },
          {
            id: 'view_upcoming_expirations',
            type: 'navigation',
            target: '/credentials',
            route: '/credentials',
            description: 'View upcoming expirations',
            searchParams: { tab: 'expiring' }
          }
        );
        break;

      case 'integration_management':
        actions.push(
          {
            id: 'sso_configuration',
            type: 'modal_open',
            target: 'sso-config-modal',
            modalType: 'sso-integration',
            description: 'Configure SSO integration'
          },
          uiActionSystem.createNavigationAction('/admin/settings', 'Manage integrations')
        );
        break;

      default:
        actions.push(
          uiActionSystem.createNavigationAction('/credentials', 'Open Credential Vault'),
          {
            id: 'credential_overview',
            type: 'navigation',
            target: '/dashboard/admin',
            route: '/dashboard/admin',
            description: 'View credential overview',
            searchParams: { tab: 'credentials' }
          }
        );
    }

    return actions;
  }

  getName(): string {
    return "CredentialVaultAgent";
  }

  getDescription(): string {
    return "Manages secure credential and certificate storage with enterprise-grade security. Handles access control, compliance tracking, document verification, and automated alerts for credential management.";
  }
}
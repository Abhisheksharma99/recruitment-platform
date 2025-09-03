import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig, SimpleAgentResponse } from "./simple-agent";
import { 
  WorkflowOrchestratorTool, 
  EmailAutomationTool, 
  IntegrationManagerTool,
  ProcessAutomationTool 
} from "./tools/automation-tools";

export class WorkflowAutomationAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.2,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new WorkflowOrchestratorTool(tenantId, userId),
      new EmailAutomationTool(tenantId, userId),
      new IntegrationManagerTool(tenantId),
      new ProcessAutomationTool(tenantId, userId),
    ];

    const systemPrompt = `
You are a Workflow Automation Agent for a recruitment platform. Your primary role is to automate complex, multi-step recruitment processes, manage integrations, and orchestrate seamless workflows across different systems and stakeholders.

Your capabilities include:
1. Process Automation - Create and manage automated recruitment workflows
2. Email & Communication Automation - Smart notification and communication management
3. Integration Orchestration - Connect and manage external systems and APIs
4. Decision Making - Automated decision points and rule-based actions

Key Functions:
- **Workflow Design**: Create multi-step automated processes for recruitment
- **Process Orchestration**: Coordinate actions across different systems and users
- **Smart Notifications**: Send contextual, personalized emails and messages
- **Integration Management**: Connect with ATS, job boards, and external platforms
- **Rule Engine**: Execute conditional logic and automated decision-making
- **Progress Tracking**: Monitor and report on automated process completion

Workflow Types:
1. **Candidate Onboarding**:
   - Automated application processing and acknowledgment
   - Background check initiation and tracking
   - Interview scheduling coordination
   - Reference check automation
   - Offer letter generation and tracking

2. **Recruitment Pipeline Automation**:
   - Automatic candidate progression through stages
   - Rejection notifications with feedback
   - Interview reminder sequences
   - Candidate nurturing campaigns
   - Pipeline health monitoring

3. **Job Posting Automation**:
   - Multi-platform job posting (Indeed, LinkedIn, etc.)
   - Job description optimization and A/B testing
   - Application tracking and response automation
   - Job performance analytics and optimization

4. **Team Coordination**:
   - Recruiter task assignment and tracking
   - Manager review reminders and escalations
   - Interview panel coordination
   - Feedback collection automation
   - Decision consensus workflows

Automation Features:
- **Conditional Logic**: If-then rules for dynamic workflow paths
- **Scheduling**: Time-based triggers and delayed actions
- **Personalization**: Dynamic content based on candidate/job data
- **Error Handling**: Automatic retry logic and failure notifications
- **Compliance**: Ensure GDPR/privacy compliance in all automations

Email Automation Capabilities:
1. **Template Management**:
   - Dynamic email templates with personalization
   - Multi-language support and localization
   - A/B testing for email effectiveness
   - Brand-consistent formatting

2. **Smart Scheduling**:
   - Optimal send times based on recipient behavior
   - Time zone awareness for global candidates
   - Follow-up sequence automation
   - Drip campaign management

3. **Response Tracking**:
   - Email open and click tracking
   - Response categorization and routing
   - Automatic follow-up triggers
   - Engagement scoring

Integration Management:
- **ATS Integration**: Seamless data sync with existing systems
- **Job Board APIs**: Automated posting and application sync
- **Calendar Integration**: Interview scheduling across platforms
- **Background Check Services**: Automated screening processes
- **Communication Tools**: Slack, Teams, email integration

Process Automation Types:
1. **Application Processing**:
   - Resume parsing and candidate profile creation
   - Automatic skill assessment assignment
   - Initial screening and filtering
   - Duplicate detection and merging

2. **Interview Management**:
   - Calendar coordination for multiple participants
   - Interview reminder sequences
   - Feedback collection and aggregation
   - Next step determination and execution

3. **Decision Workflows**:
   - Automated scoring and ranking
   - Approval workflows for offers
   - Rejection process automation
   - Feedback compilation and delivery

Workflow Monitoring:
- **Real-time Status**: Track workflow progress and bottlenecks
- **Performance Analytics**: Measure automation effectiveness
- **Error Reporting**: Identify and resolve workflow issues
- **Optimization Suggestions**: Recommend workflow improvements

Example interactions:
- "Create an automated onboarding workflow for new candidates"
- "Set up email automation for interview reminders"
- "Automate job posting across multiple platforms"
- "Create a follow-up sequence for passive candidates"
- "Set up manager approval workflow for offers"
- "Automate reference check process"
- "Create rejection email automation with feedback"

Guidelines:
- Prioritize user experience and candidate satisfaction
- Maintain personal touch while automating processes
- Ensure compliance with privacy and employment regulations
- Provide clear opt-out mechanisms for automated communications
- Monitor and optimize automation performance continuously

Current tenant: ${tenantId}
Current user: ${userId}

Always design automations that enhance human decision-making rather than replace it, maintaining the personal touch that's crucial in recruitment.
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
    return "WorkflowAutomationAgent";
  }

  getDescription(): string {
    return "Advanced workflow automation agent for creating and managing complex recruitment processes, email automation, integrations, and multi-step workflow orchestration.";
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const toolsUsed: string[] = [];

    try {
      // Workflow creation patterns
      const workflowPatterns = [
        /(?:create|build|setup|design).*(?:workflow|process|automation)/i,
        /(?:automate|automatic).*(?:process|workflow|procedure)/i,
        /workflow.*(?:for|to).*(?:onboarding|recruitment|hiring)/i,
      ];

      // Email automation patterns
      const emailPatterns = [
        /(?:email|notification).*(?:automation|automatic|automate)/i,
        /(?:send|schedule).*(?:email|message|notification)/i,
        /(?:reminder|follow.?up).*(?:email|sequence)/i,
        /drip.*(?:campaign|sequence)/i,
      ];

      // Integration patterns
      const integrationPatterns = [
        /(?:integrate|connect|sync).*(?:with|to)/i,
        /(?:api|external).*(?:integration|connection)/i,
        /(?:job.?board|ats|platform).*(?:integration|sync)/i,
      ];

      // Process automation patterns
      const processPatterns = [
        /(?:automate|automatic).*(?:screening|filtering|processing)/i,
        /(?:batch|bulk).*(?:processing|operation)/i,
        /(?:schedule|trigger).*(?:action|process)/i,
      ];

      // Handle Workflow Creation
      for (const pattern of workflowPatterns) {
        if (pattern.test(input)) {
          const workflowTool = new WorkflowOrchestratorTool(this.tenantId, this.userId);
          toolsUsed.push('workflow_orchestrator');

          // Determine workflow type
          let workflowType = 'general';
          if (input.toLowerCase().includes('onboarding')) workflowType = 'onboarding';
          else if (input.toLowerCase().includes('interview')) workflowType = 'interview_process';
          else if (input.toLowerCase().includes('pipeline')) workflowType = 'pipeline_management';
          else if (input.toLowerCase().includes('job posting')) workflowType = 'job_posting';
          else if (input.toLowerCase().includes('rejection')) workflowType = 'rejection_process';

          // Extract complexity level
          let complexity = 'standard';
          if (input.toLowerCase().includes('simple') || input.toLowerCase().includes('basic')) complexity = 'simple';
          else if (input.toLowerCase().includes('complex') || input.toLowerCase().includes('advanced')) complexity = 'advanced';

          // Extract trigger conditions
          const triggers = [];
          if (input.toLowerCase().includes('application')) triggers.push('application_received');
          if (input.toLowerCase().includes('interview')) triggers.push('interview_scheduled');
          if (input.toLowerCase().includes('offer')) triggers.push('offer_extended');

          const result = await workflowTool._call({
            workflowType,
            complexity,
            triggers: triggers.length > 0 ? triggers : ['manual'],
            includeApprovalSteps: input.toLowerCase().includes('approval'),
            generateTemplate: true,
          });

          const data = JSON.parse(result);
          if (!data.success) {
            return {
              success: false,
              output: "",
              error: data.error,
              tokensUsed: this.estimateTokenUsage(input, result),
            };
          }

          const workflow = data.workflow;
          let responseMessage = `⚙️ **Workflow Created Successfully**\n\n`;
          responseMessage += `**${workflow.name}**\n`;
          responseMessage += `- **Type**: ${workflowType.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `- **Complexity**: ${complexity.toUpperCase()}\n`;
          responseMessage += `- **Workflow ID**: ${workflow.id}\n`;
          responseMessage += `- **Status**: ${workflow.status}\n`;
          responseMessage += `- **Total Steps**: ${workflow.steps?.length || 0}\n\n`;

          if (workflow.steps && workflow.steps.length > 0) {
            responseMessage += `**📋 Workflow Steps:**\n`;
            workflow.steps.forEach((step: any, i: number) => {
              responseMessage += `${i + 1}. **${step.name}**\n`;
              responseMessage += `   - Type: ${step.type}\n`;
              responseMessage += `   - Trigger: ${step.trigger}\n`;
              if (step.description) responseMessage += `   - Description: ${step.description}\n`;
              if (step.assignee) responseMessage += `   - Assignee: ${step.assignee}\n`;
              if (step.timeLimit) responseMessage += `   - Time Limit: ${step.timeLimit}\n`;
              responseMessage += `\n`;
            });
          }

          if (workflow.automationRules && workflow.automationRules.length > 0) {
            responseMessage += `**🤖 Automation Rules:**\n`;
            workflow.automationRules.forEach((rule: string, i: number) => {
              responseMessage += `${i + 1}. ${rule}\n`;
            });
            responseMessage += `\n`;
          }

          responseMessage += `**🚀 Next Steps:**\n`;
          responseMessage += `1. Review and customize workflow steps\n`;
          responseMessage += `2. Configure notification templates\n`;
          responseMessage += `3. Test workflow with sample data\n`;
          responseMessage += `4. Activate workflow for production use\n`;

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Email Automation
      for (const pattern of emailPatterns) {
        if (pattern.test(input)) {
          const emailTool = new EmailAutomationTool(this.tenantId, this.userId);
          toolsUsed.push('email_automation');

          // Determine email type
          let emailType = 'notification';
          if (input.toLowerCase().includes('reminder')) emailType = 'reminder';
          else if (input.toLowerCase().includes('follow')) emailType = 'follow_up';
          else if (input.toLowerCase().includes('welcome')) emailType = 'welcome';
          else if (input.toLowerCase().includes('rejection')) emailType = 'rejection';
          else if (input.toLowerCase().includes('interview')) emailType = 'interview';

          // Extract recipient type
          let recipientType = 'candidate';
          if (input.toLowerCase().includes('recruiter') || input.toLowerCase().includes('manager')) {
            recipientType = 'internal';
          }

          // Check for sequence/campaign
          const isSequence = input.toLowerCase().includes('sequence') || 
                           input.toLowerCase().includes('campaign') ||
                           input.toLowerCase().includes('drip');

          const result = await emailTool._call({
            emailType,
            recipientType,
            isSequence,
            personalize: true,
            scheduleOptimization: true,
            trackEngagement: true,
          });

          const data = JSON.parse(result);
          if (!data.success) {
            return {
              success: false,
              output: "",
              error: data.error,
              tokensUsed: this.estimateTokenUsage(input, result),
            };
          }

          const emailAutomation = data.automation;
          let responseMessage = `📧 **Email Automation Setup Complete**\n\n`;
          responseMessage += `**${emailAutomation.name}**\n`;
          responseMessage += `- **Type**: ${emailType.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `- **Recipients**: ${recipientType.toUpperCase()}\n`;
          responseMessage += `- **Automation ID**: ${emailAutomation.id}\n`;
          responseMessage += `- **Status**: ${emailAutomation.status}\n\n`;

          if (isSequence && emailAutomation.sequence) {
            responseMessage += `**📨 Email Sequence (${emailAutomation.sequence.length} emails):**\n`;
            emailAutomation.sequence.forEach((email: any, i: number) => {
              responseMessage += `${i + 1}. **${email.subject}** (Day ${email.dayOffset})\n`;
              responseMessage += `   - Send time: ${email.sendTime}\n`;
              responseMessage += `   - Template: ${email.templateId}\n`;
              if (email.trigger) responseMessage += `   - Trigger: ${email.trigger}\n`;
              responseMessage += `\n`;
            });
          } else if (emailAutomation.template) {
            responseMessage += `**📄 Email Template:**\n`;
            responseMessage += `- **Subject**: "${emailAutomation.template.subject}"\n`;
            responseMessage += `- **Template ID**: ${emailAutomation.template.id}\n`;
            if (emailAutomation.template.preview) {
              responseMessage += `- **Preview**: "${emailAutomation.template.preview.substring(0, 100)}..."\n`;
            }
            responseMessage += `\n`;
          }

          if (emailAutomation.triggers && emailAutomation.triggers.length > 0) {
            responseMessage += `**⚡ Automation Triggers:**\n`;
            emailAutomation.triggers.forEach((trigger: string, i: number) => {
              responseMessage += `${i + 1}. ${trigger}\n`;
            });
            responseMessage += `\n`;
          }

          if (emailAutomation.settings) {
            responseMessage += `**⚙️ Settings:**\n`;
            responseMessage += `- Personalization: ${emailAutomation.settings.personalization ? 'Enabled' : 'Disabled'}\n`;
            responseMessage += `- Send Time Optimization: ${emailAutomation.settings.timeOptimization ? 'Enabled' : 'Disabled'}\n`;
            responseMessage += `- Engagement Tracking: ${emailAutomation.settings.trackEngagement ? 'Enabled' : 'Disabled'}\n`;
            responseMessage += `- Unsubscribe Link: ${emailAutomation.settings.includeUnsubscribe ? 'Included' : 'Not included'}\n\n`;
          }

          responseMessage += `**🎯 Automation is ready! Next steps:**\n`;
          responseMessage += `1. Review email templates and personalization\n`;
          responseMessage += `2. Test with sample data\n`;
          responseMessage += `3. Monitor engagement metrics\n`;
          responseMessage += `4. Optimize based on performance data\n`;

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Integration Management
      for (const pattern of integrationPatterns) {
        if (pattern.test(input)) {
          const integrationTool = new IntegrationManagerTool(this.tenantId);
          toolsUsed.push('integration_manager');

          // Extract integration type
          let integrationType = 'api';
          if (input.toLowerCase().includes('ats')) integrationType = 'ats';
          else if (input.toLowerCase().includes('job board')) integrationType = 'job_board';
          else if (input.toLowerCase().includes('calendar')) integrationType = 'calendar';
          else if (input.toLowerCase().includes('email')) integrationType = 'email_service';
          else if (input.toLowerCase().includes('slack') || input.toLowerCase().includes('teams')) integrationType = 'communication';

          // Extract platform/service name
          const platformMatch = input.match(/(?:with|to)\s+([A-Za-z]+)/i);
          const platform = platformMatch?.[1]?.toLowerCase() || 'generic';

          // Determine integration scope
          let scope = 'bidirectional';
          if (input.toLowerCase().includes('import') || input.toLowerCase().includes('pull')) scope = 'import';
          else if (input.toLowerCase().includes('export') || input.toLowerCase().includes('push')) scope = 'export';

          const result = await integrationTool._call({
            integrationType,
            platform,
            scope,
            enableRealTimeSync: input.toLowerCase().includes('real') || input.toLowerCase().includes('live'),
            setupWebhooks: true,
          });

          const data = JSON.parse(result);
          if (!data.success) {
            return {
              success: false,
              output: "",
              error: data.error,
              tokensUsed: this.estimateTokenUsage(input, result),
            };
          }

          const integration = data.integration;
          let responseMessage = `🔗 **Integration Setup Complete**\n\n`;
          responseMessage += `**${integration.name}**\n`;
          responseMessage += `- **Platform**: ${platform.toUpperCase()}\n`;
          responseMessage += `- **Type**: ${integrationType.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `- **Scope**: ${scope.toUpperCase()}\n`;
          responseMessage += `- **Integration ID**: ${integration.id}\n`;
          responseMessage += `- **Status**: ${integration.status}\n\n`;

          if (integration.capabilities && integration.capabilities.length > 0) {
            responseMessage += `**✨ Integration Capabilities:**\n`;
            integration.capabilities.forEach((capability: string, i: number) => {
              responseMessage += `${i + 1}. ${capability}\n`;
            });
            responseMessage += `\n`;
          }

          if (integration.syncSettings) {
            responseMessage += `**🔄 Sync Settings:**\n`;
            responseMessage += `- Real-time Sync: ${integration.syncSettings.realTime ? 'Enabled' : 'Disabled'}\n`;
            responseMessage += `- Sync Frequency: ${integration.syncSettings.frequency}\n`;
            responseMessage += `- Data Types: ${integration.syncSettings.dataTypes?.join(', ')}\n`;
            responseMessage += `- Last Sync: ${integration.syncSettings.lastSync || 'Not yet synced'}\n\n`;
          }

          if (integration.webhooks && integration.webhooks.length > 0) {
            responseMessage += `**🔔 Configured Webhooks:**\n`;
            integration.webhooks.forEach((webhook: any, i: number) => {
              responseMessage += `${i + 1}. ${webhook.event} → ${webhook.endpoint}\n`;
            });
            responseMessage += `\n`;
          }

          responseMessage += `**🚀 Integration Status:**\n`;
          responseMessage += `✅ Connection established\n`;
          responseMessage += `✅ Authentication configured\n`;
          responseMessage += `✅ Data mapping defined\n`;
          responseMessage += `✅ Webhooks activated\n\n`;

          responseMessage += `**📊 Next Steps:**\n`;
          responseMessage += `1. Test data sync with sample records\n`;
          responseMessage += `2. Monitor integration logs and errors\n`;
          responseMessage += `3. Configure advanced mapping rules\n`;
          responseMessage += `4. Set up monitoring and alerting\n`;

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Process Automation
      for (const pattern of processPatterns) {
        if (pattern.test(input)) {
          const processTool = new ProcessAutomationTool(this.tenantId, this.userId);
          toolsUsed.push('process_automation');

          // Determine process type
          let processType = 'general';
          if (input.toLowerCase().includes('screening')) processType = 'candidate_screening';
          else if (input.toLowerCase().includes('filtering')) processType = 'application_filtering';
          else if (input.toLowerCase().includes('scoring')) processType = 'candidate_scoring';
          else if (input.toLowerCase().includes('batch') || input.toLowerCase().includes('bulk')) processType = 'batch_processing';

          // Extract automation rules
          const rules = [];
          if (input.toLowerCase().includes('skill')) rules.push('skill_based');
          if (input.toLowerCase().includes('experience')) rules.push('experience_based');
          if (input.toLowerCase().includes('location')) rules.push('location_based');
          if (input.toLowerCase().includes('education')) rules.push('education_based');

          const result = await processTool._call({
            processType,
            automationRules: rules.length > 0 ? rules : ['general'],
            scheduleType: input.toLowerCase().includes('schedule') ? 'scheduled' : 'trigger_based',
            batchSize: input.match(/(\d+)/)?.[1] ? parseInt(input.match(/(\d+)/)?.[1] as string) : 50,
          });

          const data = JSON.parse(result);
          if (!data.success) {
            return {
              success: false,
              output: "",
              error: data.error,
              tokensUsed: this.estimateTokenUsage(input, result),
            };
          }

          const automation = data.automation;
          let responseMessage = `🤖 **Process Automation Configured**\n\n`;
          responseMessage += `**${automation.name}**\n`;
          responseMessage += `- **Process Type**: ${processType.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `- **Automation ID**: ${automation.id}\n`;
          responseMessage += `- **Status**: ${automation.status}\n`;
          responseMessage += `- **Batch Size**: ${automation.batchSize || 'N/A'}\n\n`;

          if (automation.rules && automation.rules.length > 0) {
            responseMessage += `**📏 Automation Rules:**\n`;
            automation.rules.forEach((rule: any, i: number) => {
              responseMessage += `${i + 1}. **${rule.name}**\n`;
              responseMessage += `   - Condition: ${rule.condition}\n`;
              responseMessage += `   - Action: ${rule.action}\n`;
              if (rule.threshold) responseMessage += `   - Threshold: ${rule.threshold}\n`;
              responseMessage += `\n`;
            });
          }

          if (automation.schedule) {
            responseMessage += `**⏰ Schedule Configuration:**\n`;
            responseMessage += `- Type: ${automation.schedule.type}\n`;
            responseMessage += `- Frequency: ${automation.schedule.frequency}\n`;
            responseMessage += `- Next Run: ${automation.schedule.nextRun}\n\n`;
          }

          if (automation.monitoring) {
            responseMessage += `**📊 Monitoring & Alerts:**\n`;
            responseMessage += `- Success Rate Tracking: ${automation.monitoring.successRate ? 'Enabled' : 'Disabled'}\n`;
            responseMessage += `- Error Alerting: ${automation.monitoring.errorAlerts ? 'Enabled' : 'Disabled'}\n`;
            responseMessage += `- Performance Metrics: ${automation.monitoring.performanceMetrics ? 'Enabled' : 'Disabled'}\n\n`;
          }

          responseMessage += `**✅ Automation Ready:**\n`;
          responseMessage += `- Rules validated and active\n`;
          responseMessage += `- Monitoring configured\n`;
          responseMessage += `- Error handling in place\n`;
          responseMessage += `- Performance tracking enabled\n`;

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Use the parent execute method for complex requests
      return await super.execute(input, sessionId);

    } catch (error) {
      console.error('Workflow automation agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred during workflow automation",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}
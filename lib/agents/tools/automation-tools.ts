import { Tool } from "@langchain/core/tools";
import { z } from "zod";

// Workflow Orchestrator Tool
const WorkflowOrchestratorSchema = z.object({
  workflowType: z.enum(['onboarding', 'interview_process', 'pipeline_management', 'job_posting', 'rejection_process', 'general']),
  complexity: z.enum(['simple', 'standard', 'advanced']),
  triggers: z.array(z.string()),
  includeApprovalSteps: z.boolean().optional(),
  generateTemplate: z.boolean().optional(),
});

export class WorkflowOrchestratorTool extends Tool {
  name = "workflow_orchestrator";
  description = "Create and manage complex multi-step automated workflows";
  schema = WorkflowOrchestratorSchema;
  
  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(input: z.infer<typeof WorkflowOrchestratorSchema>): Promise<string> {
    try {
      const mockWorkflow = {
        success: true,
        workflow: {
          id: `workflow_${Date.now()}`,
          name: this.generateWorkflowName(input.workflowType),
          type: input.workflowType,
          complexity: input.complexity,
          status: 'draft',
          steps: this.generateWorkflowSteps(input.workflowType, input.complexity),
          automationRules: this.generateAutomationRules(input.workflowType),
          triggers: input.triggers,
          approvalSteps: input.includeApprovalSteps ? this.generateApprovalSteps() : [],
        }
      };

      return JSON.stringify(mockWorkflow);
    } catch (error) {
      return JSON.stringify({
        success: false,
        error: `Workflow creation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    }
  }

  private generateWorkflowName(type: string): string {
    const names = {
      onboarding: 'Automated Candidate Onboarding Workflow',
      interview_process: 'Interview Coordination and Management Workflow',
      pipeline_management: 'Recruitment Pipeline Automation',
      job_posting: 'Multi-Platform Job Posting Workflow',
      rejection_process: 'Candidate Rejection and Feedback Workflow',
      general: 'Custom Recruitment Process Automation'
    };
    return names[type as keyof typeof names] || names.general;
  }

  private generateWorkflowSteps(type: string, complexity: string) {
    const baseSteps = this.getBaseSteps(type);
    const stepCount = complexity === 'simple' ? 3 : complexity === 'standard' ? 5 : 8;
    return baseSteps.slice(0, stepCount);
  }

  private getBaseSteps(type: string) {
    const stepTemplates = {
      onboarding: [
        { name: 'Send Welcome Email', type: 'email', trigger: 'application_received', description: 'Automated welcome message to candidate', assignee: 'system', timeLimit: '1 hour' },
        { name: 'Background Check Initiation', type: 'integration', trigger: 'offer_accepted', description: 'Trigger background check process', assignee: 'hr_team', timeLimit: '1 day' },
        { name: 'Document Collection', type: 'task', trigger: 'background_cleared', description: 'Collect required onboarding documents', assignee: 'candidate', timeLimit: '3 days' },
        { name: 'System Access Setup', type: 'automation', trigger: 'documents_complete', description: 'Create accounts and system access', assignee: 'it_team', timeLimit: '2 days' },
        { name: 'Orientation Scheduling', type: 'calendar', trigger: 'access_granted', description: 'Schedule first day and orientation', assignee: 'hr_team', timeLimit: '1 day' },
        { name: 'Manager Introduction', type: 'task', trigger: 'orientation_scheduled', description: 'Connect with direct manager', assignee: 'manager', timeLimit: '1 day' },
        { name: 'Buddy Assignment', type: 'task', trigger: 'manager_assigned', description: 'Assign workplace buddy for support', assignee: 'hr_team', timeLimit: '1 day' },
        { name: 'First Week Check-in', type: 'task', trigger: 'start_date', description: 'Schedule first week feedback session', assignee: 'manager', timeLimit: '5 days' }
      ],
      interview_process: [
        { name: 'Interview Scheduling', type: 'calendar', trigger: 'application_approved', description: 'Schedule initial phone screening', assignee: 'recruiter', timeLimit: '2 days' },
        { name: 'Send Interview Details', type: 'email', trigger: 'interview_scheduled', description: 'Send calendar invite and preparation materials', assignee: 'system', timeLimit: '1 hour' },
        { name: 'Interview Reminder', type: 'email', trigger: 'scheduled', description: 'Send 24h and 2h reminders', assignee: 'system', timeLimit: 'auto' },
        { name: 'Conduct Interview', type: 'task', trigger: 'reminder_sent', description: 'Conduct scheduled interview', assignee: 'interviewer', timeLimit: 'scheduled' },
        { name: 'Collect Feedback', type: 'form', trigger: 'interview_completed', description: 'Gather structured interview feedback', assignee: 'interviewer', timeLimit: '24 hours' },
        { name: 'Next Round Decision', type: 'approval', trigger: 'feedback_submitted', description: 'Decide on advancing to next round', assignee: 'hiring_manager', timeLimit: '2 days' },
        { name: 'Schedule Technical Assessment', type: 'task', trigger: 'approved_next_round', description: 'Arrange technical evaluation', assignee: 'technical_team', timeLimit: '3 days' },
        { name: 'Final Interview Panel', type: 'calendar', trigger: 'technical_passed', description: 'Schedule final panel interview', assignee: 'recruiter', timeLimit: '3 days' }
      ],
      pipeline_management: [
        { name: 'Application Auto-Screening', type: 'automation', trigger: 'application_received', description: 'Initial automated candidate screening', assignee: 'system', timeLimit: '1 hour' },
        { name: 'Qualification Assessment', type: 'automation', trigger: 'screening_passed', description: 'Assess candidate qualifications against job requirements', assignee: 'system', timeLimit: '2 hours' },
        { name: 'Recruiter Review', type: 'task', trigger: 'qualified', description: 'Manual review by recruitment team', assignee: 'recruiter', timeLimit: '1 day' },
        { name: 'Move to Interview Stage', type: 'automation', trigger: 'recruiter_approved', description: 'Progress candidate to interview pipeline', assignee: 'system', timeLimit: '1 hour' },
        { name: 'Pipeline Health Check', type: 'monitoring', trigger: 'daily', description: 'Monitor pipeline performance and bottlenecks', assignee: 'system', timeLimit: 'continuous' },
        { name: 'Candidate Communication', type: 'email', trigger: 'stage_change', description: 'Update candidate on application status', assignee: 'system', timeLimit: '2 hours' },
        { name: 'Performance Analytics', type: 'reporting', trigger: 'weekly', description: 'Generate pipeline performance reports', assignee: 'system', timeLimit: 'weekly' },
        { name: 'Process Optimization', type: 'analysis', trigger: 'monthly', description: 'Analyze and optimize pipeline processes', assignee: 'analytics_team', timeLimit: 'monthly' }
      ],
      job_posting: [
        { name: 'Job Description Review', type: 'approval', trigger: 'job_created', description: 'Review and approve job posting content', assignee: 'hiring_manager', timeLimit: '1 day' },
        { name: 'Multi-Platform Publishing', type: 'integration', trigger: 'approved', description: 'Post to LinkedIn, Indeed, and job boards', assignee: 'system', timeLimit: '1 hour' },
        { name: 'SEO Optimization', type: 'automation', trigger: 'published', description: 'Optimize posting for search visibility', assignee: 'system', timeLimit: '2 hours' },
        { name: 'Performance Monitoring', type: 'monitoring', trigger: 'live', description: 'Track application rates and engagement', assignee: 'system', timeLimit: 'continuous' },
        { name: 'Application Management', type: 'automation', trigger: 'applications_received', description: 'Sort and prioritize incoming applications', assignee: 'system', timeLimit: 'continuous' },
        { name: 'Posting Analytics', type: 'reporting', trigger: 'weekly', description: 'Generate posting performance reports', assignee: 'system', timeLimit: 'weekly' },
        { name: 'A/B Testing', type: 'experiment', trigger: 'sufficient_data', description: 'Test different posting variations', assignee: 'system', timeLimit: 'ongoing' },
        { name: 'Budget Optimization', type: 'automation', trigger: 'performance_data', description: 'Optimize spending across platforms', assignee: 'system', timeLimit: 'daily' }
      ],
      rejection_process: [
        { name: 'Rejection Decision Recording', type: 'task', trigger: 'interview_completed', description: 'Document rejection decision and reasons', assignee: 'interviewer', timeLimit: '1 day' },
        { name: 'Feedback Compilation', type: 'automation', trigger: 'decision_recorded', description: 'Compile constructive feedback for candidate', assignee: 'system', timeLimit: '2 hours' },
        { name: 'Personalized Rejection Email', type: 'email', trigger: 'feedback_ready', description: 'Send personalized rejection with feedback', assignee: 'system', timeLimit: '4 hours' },
        { name: 'Talent Pool Addition', type: 'automation', trigger: 'email_sent', description: 'Add to talent pool for future opportunities', assignee: 'system', timeLimit: '1 hour' },
        { name: 'Follow-up Scheduling', type: 'task', trigger: 'added_to_pool', description: 'Schedule future outreach for relevant roles', assignee: 'system', timeLimit: '1 hour' },
        { name: 'Experience Feedback Request', type: 'email', trigger: '1_week_delay', description: 'Request feedback on interview experience', assignee: 'system', timeLimit: '1 week post' },
        { name: 'Process Improvement Analysis', type: 'analysis', trigger: 'feedback_received', description: 'Analyze rejection patterns for improvement', assignee: 'analytics_team', timeLimit: 'monthly' },
        { name: 'Candidate Relationship Maintenance', type: 'automation', trigger: 'quarterly', description: 'Maintain relationship with quality candidates', assignee: 'system', timeLimit: 'quarterly' }
      ],
      general: [
        { name: 'Process Trigger', type: 'automation', trigger: 'event_received', description: 'Initial process trigger and validation', assignee: 'system', timeLimit: '1 hour' },
        { name: 'Data Processing', type: 'automation', trigger: 'process_started', description: 'Process and validate incoming data', assignee: 'system', timeLimit: '2 hours' },
        { name: 'Human Review', type: 'task', trigger: 'data_processed', description: 'Manual review and decision making', assignee: 'team_member', timeLimit: '1 day' },
        { name: 'Action Execution', type: 'automation', trigger: 'review_completed', description: 'Execute approved actions', assignee: 'system', timeLimit: '1 hour' },
        { name: 'Notification Sending', type: 'email', trigger: 'action_completed', description: 'Notify relevant stakeholders', assignee: 'system', timeLimit: '30 minutes' },
        { name: 'Results Monitoring', type: 'monitoring', trigger: 'notification_sent', description: 'Monitor process results and performance', assignee: 'system', timeLimit: 'continuous' },
        { name: 'Follow-up Tasks', type: 'task', trigger: 'monitoring_complete', description: 'Execute any required follow-up actions', assignee: 'team_member', timeLimit: '2 days' },
        { name: 'Process Completion', type: 'automation', trigger: 'follow_up_done', description: 'Mark process as complete and archive', assignee: 'system', timeLimit: '1 hour' }
      ]
    };
    
    return stepTemplates[type as keyof typeof stepTemplates] || stepTemplates.general;
  }

  private generateAutomationRules(type: string): string[] {
    const rules = {
      onboarding: [
        'Automatically send welcome email when application is accepted',
        'Trigger background check when offer is signed',
        'Create system accounts when documentation is complete',
        'Schedule orientation when all prerequisites are met'
      ],
      interview_process: [
        'Auto-schedule phone screening for qualified candidates',
        'Send interview reminders 24 hours and 2 hours before',
        'Progress to next round when feedback score > 75%',
        'Generate offer when all interviews are positive'
      ],
      pipeline_management: [
        'Auto-screen applications based on minimum requirements',
        'Move qualified candidates to recruiter review queue',
        'Send status updates when stage changes occur',
        'Flag stalled applications for manual review'
      ],
      job_posting: [
        'Publish to all configured job boards when approved',
        'Optimize posting based on performance metrics',
        'Pause low-performing postings automatically',
        'Generate weekly performance reports'
      ],
      rejection_process: [
        'Send personalized rejection emails with feedback',
        'Add strong candidates to talent pool',
        'Schedule follow-up for future opportunities',
        'Request candidate experience feedback'
      ],
      general: [
        'Execute actions based on defined triggers',
        'Send notifications to relevant stakeholders',
        'Monitor process performance and health',
        'Escalate issues when thresholds are exceeded'
      ]
    };
    
    return rules[type as keyof typeof rules] || rules.general;
  }

  private generateApprovalSteps() {
    return [
      { step: 'Manager Approval', required: true, role: 'hiring_manager' },
      { step: 'Budget Approval', required: true, role: 'finance_team' },
      { step: 'HR Review', required: false, role: 'hr_team' },
      { step: 'Executive Sign-off', required: false, role: 'executive_team' }
    ];
  }
}

// Email Automation Tool
const EmailAutomationSchema = z.object({
  emailType: z.enum(['notification', 'reminder', 'follow_up', 'welcome', 'rejection', 'interview']),
  recipientType: z.enum(['candidate', 'internal']),
  isSequence: z.boolean(),
  personalize: z.boolean().optional(),
  scheduleOptimization: z.boolean().optional(),
  trackEngagement: z.boolean().optional(),
});

export class EmailAutomationTool extends Tool {
  name = "email_automation";
  description = "Create and manage automated email campaigns and sequences";
  schema = EmailAutomationSchema;
  
  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(input: z.infer<typeof EmailAutomationSchema>): Promise<string> {
    try {
      const mockAutomation = {
        success: true,
        automation: {
          id: `email_automation_${Date.now()}`,
          name: this.generateEmailAutomationName(input.emailType, input.recipientType),
          type: input.emailType,
          recipients: input.recipientType,
          status: 'active',
          sequence: input.isSequence ? this.generateEmailSequence(input.emailType) : null,
          template: !input.isSequence ? this.generateEmailTemplate(input.emailType) : null,
          triggers: this.generateEmailTriggers(input.emailType),
          settings: {
            personalization: input.personalize || true,
            timeOptimization: input.scheduleOptimization || true,
            trackEngagement: input.trackEngagement || true,
            includeUnsubscribe: true,
          }
        }
      };

      return JSON.stringify(mockAutomation);
    } catch (error) {
      return JSON.stringify({
        success: false,
        error: `Email automation setup failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    }
  }

  private generateEmailAutomationName(emailType: string, recipientType: string): string {
    return `${emailType.replace('_', ' ').toUpperCase()} Automation - ${recipientType.toUpperCase()} Communications`;
  }

  private generateEmailSequence(emailType: string) {
    const sequences = {
      follow_up: [
        { dayOffset: 0, subject: 'Thank you for your application', templateId: 'follow_up_1', sendTime: '09:00' },
        { dayOffset: 3, subject: 'Application status update', templateId: 'follow_up_2', sendTime: '14:00' },
        { dayOffset: 7, subject: 'Next steps in our process', templateId: 'follow_up_3', sendTime: '10:00' },
        { dayOffset: 14, subject: 'We\'d love to hear from you', templateId: 'follow_up_4', sendTime: '11:00' }
      ],
      reminder: [
        { dayOffset: 0, subject: 'Interview confirmation', templateId: 'reminder_1', sendTime: '09:00', trigger: 'interview_scheduled' },
        { dayOffset: 0, subject: 'Interview reminder - Tomorrow', templateId: 'reminder_2', sendTime: '17:00', trigger: 'day_before' },
        { dayOffset: 0, subject: 'Interview starting in 2 hours', templateId: 'reminder_3', sendTime: 'dynamic', trigger: '2_hours_before' }
      ],
      welcome: [
        { dayOffset: 0, subject: 'Welcome to our recruitment process!', templateId: 'welcome_1', sendTime: '09:00' },
        { dayOffset: 1, subject: 'What to expect next', templateId: 'welcome_2', sendTime: '10:00' },
        { dayOffset: 7, subject: 'How are we doing so far?', templateId: 'welcome_3', sendTime: '14:00' }
      ]
    };
    
    return sequences[emailType as keyof typeof sequences] || sequences.follow_up;
  }

  private generateEmailTemplate(emailType: string) {
    const templates = {
      notification: {
        id: 'notification_template',
        subject: 'Application Status Update',
        preview: 'We wanted to update you on your application status and next steps in our process...'
      },
      rejection: {
        id: 'rejection_template',
        subject: 'Thank you for your interest in [Position]',
        preview: 'Thank you for taking the time to interview with us. While we were impressed with your background...'
      },
      interview: {
        id: 'interview_template',
        subject: 'Interview Scheduled - [Position] at [Company]',
        preview: 'We\'re excited to move forward with your application. Your interview has been scheduled for...'
      }
    };
    
    return templates[emailType as keyof typeof templates] || templates.notification;
  }

  private generateEmailTriggers(emailType: string): string[] {
    const triggers = {
      notification: ['status_change', 'application_update', 'document_received'],
      reminder: ['interview_scheduled', 'deadline_approaching', 'follow_up_due'],
      follow_up: ['application_submitted', 'interview_completed', 'no_response'],
      welcome: ['application_received', 'candidate_registered', 'process_started'],
      rejection: ['interview_completed', 'decision_made', 'position_filled'],
      interview: ['screening_passed', 'recruiter_approved', 'schedule_requested']
    };
    
    return triggers[emailType as keyof typeof triggers] || triggers.notification;
  }
}

// Integration Manager Tool
const IntegrationManagerSchema = z.object({
  integrationType: z.enum(['ats', 'job_board', 'calendar', 'email_service', 'communication', 'api']),
  platform: z.string(),
  scope: z.enum(['import', 'export', 'bidirectional']),
  enableRealTimeSync: z.boolean().optional(),
  setupWebhooks: z.boolean().optional(),
});

export class IntegrationManagerTool extends Tool {
  name = "integration_manager";
  description = "Manage integrations with external platforms and services";
  schema = IntegrationManagerSchema;
  
  constructor(private tenantId: string) {
    super();
  }

  async _call(input: z.infer<typeof IntegrationManagerSchema>): Promise<string> {
    try {
      const mockIntegration = {
        success: true,
        integration: {
          id: `integration_${Date.now()}`,
          name: `${input.platform} ${input.integrationType} Integration`,
          platform: input.platform,
          type: input.integrationType,
          scope: input.scope,
          status: 'active',
          capabilities: this.generateIntegrationCapabilities(input.integrationType, input.platform),
          syncSettings: {
            realTime: input.enableRealTimeSync || false,
            frequency: input.enableRealTimeSync ? 'real-time' : 'hourly',
            dataTypes: this.getDataTypes(input.integrationType),
            lastSync: null,
          },
          webhooks: input.setupWebhooks ? this.generateWebhooks(input.integrationType) : [],
        }
      };

      return JSON.stringify(mockIntegration);
    } catch (error) {
      return JSON.stringify({
        success: false,
        error: `Integration setup failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    }
  }

  private generateIntegrationCapabilities(integrationType: string, platform: string): string[] {
    const capabilities = {
      ats: [
        'Sync candidate profiles and applications',
        'Two-way status updates and pipeline progression',
        'Interview scheduling and feedback synchronization',
        'Automated data validation and deduplication'
      ],
      job_board: [
        'Automated job posting and updates',
        'Application import and candidate sync',
        'Performance tracking and analytics',
        'Budget management and optimization'
      ],
      calendar: [
        'Interview scheduling and coordination',
        'Automatic conflict detection and resolution',
        'Room booking and resource management',
        'Reminder and notification integration'
      ],
      email_service: [
        'Template management and personalization',
        'Campaign automation and sequencing',
        'Engagement tracking and analytics',
        'Bounce and unsubscribe management'
      ],
      communication: [
        'Team notifications and updates',
        'Interview coordination messages',
        'Candidate status broadcasts',
        'Alert and escalation management'
      ],
      api: [
        'Custom data exchange and synchronization',
        'Real-time event streaming',
        'Webhook-based automation triggers',
        'Custom business logic integration'
      ]
    };
    
    return capabilities[integrationType as keyof typeof capabilities] || capabilities.api;
  }

  private getDataTypes(integrationType: string): string[] {
    const dataTypes = {
      ats: ['candidates', 'applications', 'interviews', 'feedback', 'jobs'],
      job_board: ['job_postings', 'applications', 'performance_metrics', 'budgets'],
      calendar: ['events', 'availability', 'resources', 'attendees'],
      email_service: ['templates', 'campaigns', 'recipients', 'engagement_data'],
      communication: ['messages', 'notifications', 'channels', 'user_data'],
      api: ['custom_objects', 'events', 'configurations', 'metadata']
    };
    
    return dataTypes[integrationType as keyof typeof dataTypes] || dataTypes.api;
  }

  private generateWebhooks(integrationType: string) {
    const webhooks = {
      ats: [
        { event: 'application_received', endpoint: '/webhooks/ats/application' },
        { event: 'status_changed', endpoint: '/webhooks/ats/status' },
        { event: 'interview_scheduled', endpoint: '/webhooks/ats/interview' }
      ],
      job_board: [
        { event: 'application_submitted', endpoint: '/webhooks/jobs/application' },
        { event: 'posting_expired', endpoint: '/webhooks/jobs/expired' },
        { event: 'budget_alert', endpoint: '/webhooks/jobs/budget' }
      ],
      calendar: [
        { event: 'event_created', endpoint: '/webhooks/calendar/created' },
        { event: 'event_updated', endpoint: '/webhooks/calendar/updated' },
        { event: 'event_cancelled', endpoint: '/webhooks/calendar/cancelled' }
      ]
    };
    
    return webhooks[integrationType as keyof typeof webhooks] || [
      { event: 'data_changed', endpoint: '/webhooks/generic/change' },
      { event: 'error_occurred', endpoint: '/webhooks/generic/error' }
    ];
  }
}

// Process Automation Tool
const ProcessAutomationSchema = z.object({
  processType: z.enum(['candidate_screening', 'application_filtering', 'candidate_scoring', 'batch_processing']),
  automationRules: z.array(z.string()),
  scheduleType: z.enum(['trigger_based', 'scheduled']),
  batchSize: z.number().optional(),
});

export class ProcessAutomationTool extends Tool {
  name = "process_automation";
  description = "Automate recruitment processes with rule-based logic and scheduling";
  schema = ProcessAutomationSchema;
  
  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(input: z.infer<typeof ProcessAutomationSchema>): Promise<string> {
    try {
      const mockAutomation = {
        success: true,
        automation: {
          id: `process_automation_${Date.now()}`,
          name: this.generateProcessName(input.processType),
          type: input.processType,
          status: 'active',
          batchSize: input.batchSize || 50,
          rules: this.generateProcessRules(input.processType, input.automationRules),
          schedule: input.scheduleType === 'scheduled' ? this.generateSchedule() : null,
          monitoring: {
            successRate: true,
            errorAlerts: true,
            performanceMetrics: true,
          }
        }
      };

      return JSON.stringify(mockAutomation);
    } catch (error) {
      return JSON.stringify({
        success: false,
        error: `Process automation setup failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    }
  }

  private generateProcessName(processType: string): string {
    const names = {
      candidate_screening: 'Automated Candidate Screening Process',
      application_filtering: 'Application Filtering and Prioritization',
      candidate_scoring: 'AI-Powered Candidate Scoring System',
      batch_processing: 'Batch Processing Automation'
    };
    
    return names[processType as keyof typeof names] || 'Custom Process Automation';
  }

  private generateProcessRules(processType: string, ruleTypes: string[]) {
    const ruleTemplates = {
      skill_based: {
        name: 'Skill Matching Rule',
        condition: 'candidate.skills.matches >= 70%',
        action: 'advance_to_review',
        threshold: 70
      },
      experience_based: {
        name: 'Experience Requirements Rule',
        condition: 'candidate.experience >= job.minimum_experience',
        action: 'qualify_candidate',
        threshold: null
      },
      location_based: {
        name: 'Location Compatibility Rule',
        condition: 'candidate.location.matches(job.location) OR job.remote_allowed',
        action: 'location_approved',
        threshold: null
      },
      education_based: {
        name: 'Education Requirements Rule',
        condition: 'candidate.education.level >= job.education_requirement',
        action: 'education_verified',
        threshold: null
      },
      general: {
        name: 'General Qualification Rule',
        condition: 'candidate.overall_score >= 60',
        action: 'proceed_to_next_stage',
        threshold: 60
      }
    };

    return ruleTypes.map(ruleType => 
      ruleTemplates[ruleType as keyof typeof ruleTemplates] || ruleTemplates.general
    );
  }

  private generateSchedule() {
    return {
      type: 'recurring',
      frequency: 'hourly',
      nextRun: new Date(Date.now() + 3600000).toISOString(), // 1 hour from now
      timezone: 'UTC',
      activeHours: '09:00-17:00'
    };
  }
}
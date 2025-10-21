import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse } from "./simple-agent";
import { CandidateSearchAgent } from "./candidate-search-agent";
import { ResumeProcessorAgent } from "./resume-processor-agent";
import { ResumeMatchingAgent } from "./resume-matching-agent";
import { GeneralAgent } from "./general-agent";
import { JobManagementAgent } from "./job-management-agent";
import { HRMManagementAgent } from "./hrm-management-agent";
import { ApplicationPipelineAgent } from "./application-pipeline-agent";
import { AnalyticsInsightsAgent } from "./analytics-insights-agent";
import { TestingAssessmentAgent } from "./testing-assessment-agent";
import { MultiModalAgent } from "./multi-modal-agent";
import { SemanticSearchAgent } from "./semantic-search-agent";
import { WorkflowAutomationAgent } from "./workflow-automation-agent";
import { PredictiveAnalyticsAgent } from "./predictive-analytics-agent";
import { IntentUnderstandingAgent } from "./intent-understanding-agent";
import { AdminManagementAgent } from "./admin-management-agent";
import { SchedulingAgent } from "./scheduling-agent";
import { CommunicationAgent } from "./communication-agent";
import { WellbeingAgent } from "./wellbeing-agent";
import { PerformanceManagementAgent } from "./performance-management-agent";
import { PayrollManagementAgent } from "./payroll-management-agent";
import { VROnboardingAgent } from "./vr-onboarding-agent";
import { CredentialVaultAgent } from "./credential-vault-agent";
import { TimeAttendanceAgent } from "./time-attendance-agent";
import { OrgChartBuilderAgent } from "./org-chart-builder-agent";
import { CompanyDataAgent } from "./company-data-agent";
import { LeadScoringAgent } from "./lead-scoring-agent";

export interface AgentMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  agent?: string;
}

export interface ChatSession {
  sessionId: string;
  messages: AgentMessage[];
  tenantId: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

export class AgentCoordinator {
  private agents: Map<string, SimpleAgent> = new Map();
  private classificationModel: ChatGoogleGenerativeAI;
  private intentAgent: IntentUnderstandingAgent;
  private tenantId: string;
  private userId: string;

  constructor(tenantId: string, userId: string) {
    this.tenantId = tenantId;
    this.userId = userId;

    // Initialize classification model
    this.classificationModel = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0,
      apiKey: process.env.GEMINI_API_KEY,
    });

    // Initialize intent understanding agent
    this.intentAgent = new IntentUnderstandingAgent(tenantId, userId);

    // Initialize agents
    this.initializeAgents();
  }

  private initializeAgents(): void {
    const candidateSearchAgent = new CandidateSearchAgent(this.tenantId, this.userId);
    const resumeProcessorAgent = new ResumeProcessorAgent(this.tenantId, this.userId);
    const resumeMatchingAgent = new ResumeMatchingAgent(this.tenantId, this.userId);
    const generalAgent = new GeneralAgent(this.tenantId, this.userId);
    const jobManagementAgent = new JobManagementAgent(this.tenantId, this.userId);
    const hrmManagementAgent = new HRMManagementAgent(this.tenantId, this.userId);
    const applicationPipelineAgent = new ApplicationPipelineAgent(this.tenantId, this.userId);
    const analyticsInsightsAgent = new AnalyticsInsightsAgent(this.tenantId, this.userId);
    const testingAssessmentAgent = new TestingAssessmentAgent(this.tenantId, this.userId);
    const multiModalAgent = new MultiModalAgent(this.tenantId, this.userId);
    const semanticSearchAgent = new SemanticSearchAgent(this.tenantId, this.userId);
    const workflowAutomationAgent = new WorkflowAutomationAgent(this.tenantId, this.userId);
    const predictiveAnalyticsAgent = new PredictiveAnalyticsAgent(this.tenantId, this.userId);
    const adminManagementAgent = new AdminManagementAgent(this.tenantId, this.userId);
    const schedulingAgent = new SchedulingAgent(this.tenantId, this.userId);
    const communicationAgent = new CommunicationAgent(this.tenantId, this.userId);
    const wellbeingAgent = new WellbeingAgent(this.tenantId, this.userId);
    const performanceManagementAgent = new PerformanceManagementAgent(this.tenantId, this.userId);
    const payrollManagementAgent = new PayrollManagementAgent(this.tenantId, this.userId);
    const vrOnboardingAgent = new VROnboardingAgent(this.tenantId, this.userId);
    const credentialVaultAgent = new CredentialVaultAgent(this.tenantId, this.userId);
    const timeAttendanceAgent = new TimeAttendanceAgent(this.tenantId, this.userId);
    const orgChartBuilderAgent = new OrgChartBuilderAgent(this.tenantId, this.userId);
    const companyDataAgent = new CompanyDataAgent(this.tenantId, this.userId);
    const leadScoringAgent = new LeadScoringAgent(this.tenantId, this.userId);

    this.agents.set('candidate_search', candidateSearchAgent);
    this.agents.set('resume_processor', resumeProcessorAgent);
    this.agents.set('resume_matching', resumeMatchingAgent);
    this.agents.set('general', generalAgent);
    this.agents.set('job_management', jobManagementAgent);
    this.agents.set('hrm_management', hrmManagementAgent);
    this.agents.set('application_pipeline', applicationPipelineAgent);
    this.agents.set('analytics_insights', analyticsInsightsAgent);
    this.agents.set('testing_assessment', testingAssessmentAgent);
    this.agents.set('multimodal_processing', multiModalAgent);
    this.agents.set('semantic_search', semanticSearchAgent);
    this.agents.set('workflow_automation', workflowAutomationAgent);
    this.agents.set('predictive_analytics', predictiveAnalyticsAgent);
    this.agents.set('admin_management', adminManagementAgent);
    this.agents.set('scheduling', schedulingAgent);
    this.agents.set('communication', communicationAgent);
    this.agents.set('wellbeing', wellbeingAgent);
    this.agents.set('performance_management', performanceManagementAgent);
    this.agents.set('payroll_management', payrollManagementAgent);
    this.agents.set('vr_onboarding', vrOnboardingAgent);
    this.agents.set('credential_vault', credentialVaultAgent);
    this.agents.set('time_attendance', timeAttendanceAgent);
    this.agents.set('org_chart_builder', orgChartBuilderAgent);
    this.agents.set('company_data', companyDataAgent);
    this.agents.set('lead_scoring', leadScoringAgent);
  }

  async processMessage(message: string, sessionId?: string): Promise<SimpleAgentResponse> {
    try {
      // First, understand the intent using the intent understanding agent
      const intentAnalysis = await this.intentAgent.analyzeIntent(message);

      console.log('Intent analysis result:', intentAnalysis);

      // Check if we should proceed or need clarification
      if (!intentAnalysis.shouldProceed) {
        return {
          success: false,
          output: intentAnalysis.clarificationNeeded || "I need more information to help you. Could you please provide more details about what you'd like to do?",
          error: "Insufficient information to proceed"
        };
      }

      // Check for unsupported requests
      if (intentAnalysis.intent === 'unsupported_request') {
        return {
          success: false,
          output: "I'm sorry, but I can't help with that request. I'm designed to assist with recruitment-related tasks like candidate search, resume processing, job management, and analytics.",
          error: "Unsupported request type"
        };
      }

      // Map intent to agent type
      const agentType = this.mapIntentToAgentType(intentAnalysis.intent);

      // Get the appropriate agent
      const agent = this.agents.get(agentType);

      if (!agent) {
        return {
          success: false,
          output: "",
          error: `No agent available for intent type: ${agentType}`
        };
      }

      // Execute the agent with enhanced context
      const enhancedMessage = this.enhanceMessageWithIntent(message, intentAnalysis);
      const response = await agent.execute(enhancedMessage, sessionId);

      // Add intent analysis information to the response
      return {
        ...response,
        output: response.output,
        tokensUsed: response.tokensUsed || 0,
        toolsUsed: response.toolsUsed || []
      };

    } catch (error) {
      console.error('Error in agent coordinator:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error in agent coordination",
      };
    }
  }

  private mapIntentToAgentType(intent: string): string {
    const intentMapping: Record<string, string> = {
      'candidate_search': 'candidate_search',
      'resume_processing': 'resume_processor',
      'resume_matching': 'resume_matching',
      'job_management': 'job_management',
      'application_pipeline': 'application_pipeline',
      'analytics_insights': 'analytics_insights',
      'testing_assessment': 'testing_assessment',
      'employee_management': 'hrm_management',
      'admin_management': 'admin_management',
      'scheduling': 'scheduling',
      'communication': 'communication',
      'wellbeing': 'wellbeing',
      'performance_management': 'performance_management',
      'payroll_management': 'payroll_management',
      'vr_onboarding': 'vr_onboarding',
      'credential_vault': 'credential_vault',
      'time_attendance': 'time_attendance',
      'org_chart_builder': 'org_chart_builder',
      'company_data': 'company_data',
      'general_inquiry': 'general',
      'clarification_needed': 'general'
    };

    return intentMapping[intent] || 'general';
  }

  private enhanceMessageWithIntent(message: string, intentAnalysis: any): string {
    // Add intent context to help the agent understand the user's goal
    const intentContext = `[INTENT_CONTEXT: User intent detected as "${intentAnalysis.intent}" with ${intentAnalysis.confidence}% confidence. Required info: ${intentAnalysis.requiredInfo.join(', ')}. Suggested action: ${intentAnalysis.suggestedAction}]\n\n`;

    return intentContext + message;
  }

  private async classifyIntent(message: string): Promise<string> {
    const classificationPrompt = `
Analyze this user message and classify it into one of the following agent types:

Agent Types:
1. "candidate_search" - For finding candidates, searching by skills/experience/location, analyzing applications
2. "resume_processor" - For processing resume files, parsing resumes, creating candidate records from resumes
3. "resume_matching" - For matching resumes against jobs, candidate-job analysis, resume scoring, hiring recommendations, batch resume analysis
4. "job_management" - For creating jobs, generating job descriptions, managing job postings, job requirements
5. "hrm_management" - For HR operations like employee management, attendance tracking, department operations, employee search
6. "application_pipeline" - For managing candidate pipeline, moving candidates between stages, pipeline analytics, application management
7. "analytics_insights" - For recruitment analytics, performance metrics, insights generation, hiring trends, data analysis
8. "testing_assessment" - For creating tests, assigning assessments, evaluating submissions, test management
9. "multimodal_processing" - For analyzing documents, images, videos, PDFs, portfolios, certificates, interview videos
10. "semantic_search" - For intelligent search, natural language queries, candidate matching, cross-platform discovery
11. "workflow_automation" - For creating automated workflows, email sequences, process automation, integration management
12. "predictive_analytics" - For ML predictions, forecasting, real-time monitoring, advanced visualizations, pattern analysis
13. "general" - For general questions or unclear intent

Classification Rules:
- If the message mentions searching, finding candidates by criteria → "candidate_search"
- If the message mentions parsing, uploading, processing resume files → "resume_processor"
- If the message mentions matching resumes to jobs, analyzing candidate fit, resume scoring, hiring recommendations → "resume_matching"
- If the message mentions creating jobs, job postings, job descriptions, or hiring for roles → "job_management"
- If the message mentions employees, attendance, departments, HR operations → "hrm_management"
- If the message mentions pipeline, moving candidates, stage management, pipeline analytics → "application_pipeline"
- If the message mentions analytics, insights, metrics, performance, trends, reports → "analytics_insights"
- If the message mentions tests, assessments, evaluating submissions, test creation → "testing_assessment"
- If the message mentions documents, images, videos, PDFs, portfolios, certificates, analysis → "multimodal_processing"
- If the message mentions intelligent search, semantic search, natural language queries, cross-platform → "semantic_search"
- If the message mentions workflows, automation, email sequences, processes, integrations → "workflow_automation"
- If the message mentions predictions, forecasting, ML, machine learning, visualization, monitoring → "predictive_analytics"
- If the message is unclear or general → "general"

Examples:
- "Find candidates with React experience" → candidate_search
- "Process this resume file" → resume_processor
- "Analyze candidate John for the job Software Engineer" → resume_matching
- "Match this resume against the Frontend Developer position" → resume_matching
- "Find best candidates for Software Engineer job" → resume_matching
- "Compare candidate profiles with job requirements" → resume_matching
- "Create a job for Senior Frontend Developer" → job_management
- "Show all employees in Engineering department" → hrm_management
- "Clock in employee EMP-123" → hrm_management
- "Move candidate to technical interview stage" → application_pipeline
- "Show pipeline analytics for this month" → analytics_insights
- "Generate a technical test for Java developer" → testing_assessment
- "Evaluate test submission 123" → testing_assessment
- "Analyze this PDF document" → multimodal_processing
- "Process this video interview" → multimodal_processing
- "Find similar candidates using AI" → semantic_search
- "Search across LinkedIn and GitHub" → semantic_search
- "Create automated email workflow" → workflow_automation
- "Set up integration with ATS" → workflow_automation
- "Predict time to hire for this role" → predictive_analytics
- "Create real-time dashboard" → predictive_analytics
- "Generate ML insights from hiring data" → predictive_analytics
- "Hello" → general

User Message: "${message}"

Respond with only the agent type (candidate_search, resume_processor, job_management, hrm_management, application_pipeline, analytics_insights, testing_assessment, multimodal_processing, semantic_search, workflow_automation, predictive_analytics, or general):
`;

    try {
      const result = await this.classificationModel.invoke(classificationPrompt);
      const classification = result.content.toString().trim().toLowerCase();
      
      // Validate classification
      const validTypes = ['candidate_search', 'resume_processor', 'job_management', 'hrm_management', 'application_pipeline', 'analytics_insights', 'testing_assessment', 'multimodal_processing', 'semantic_search', 'workflow_automation', 'predictive_analytics', 'general'];
      if (validTypes.includes(classification)) {
        return classification;
      }
      
      // Fallback classification based on keywords
      if (message.toLowerCase().includes('document') || 
          message.toLowerCase().includes('image') || 
          message.toLowerCase().includes('video') ||
          message.toLowerCase().includes('pdf') ||
          message.toLowerCase().includes('analyze') ||
          message.toLowerCase().includes('portfolio') ||
          message.toLowerCase().includes('certificate') ||
          message.toLowerCase().includes('interview video')) {
        return 'multimodal_processing';
      }
      
      if (message.toLowerCase().includes('predict') || 
          message.toLowerCase().includes('forecast') ||
          message.toLowerCase().includes('ml') ||
          message.toLowerCase().includes('machine learning') ||
          message.toLowerCase().includes('visualization') ||
          message.toLowerCase().includes('dashboard') ||
          message.toLowerCase().includes('monitoring') ||
          message.toLowerCase().includes('real-time')) {
        return 'predictive_analytics';
      }
      
      if (message.toLowerCase().includes('workflow') || 
          message.toLowerCase().includes('automation') ||
          message.toLowerCase().includes('email sequence') ||
          message.toLowerCase().includes('integrate') ||
          message.toLowerCase().includes('process automation') ||
          message.toLowerCase().includes('automate')) {
        return 'workflow_automation';
      }
      
      if (message.toLowerCase().includes('semantic') || 
          message.toLowerCase().includes('intelligent search') ||
          message.toLowerCase().includes('natural language') ||
          message.toLowerCase().includes('cross-platform') ||
          message.toLowerCase().includes('linkedin') ||
          message.toLowerCase().includes('github') ||
          message.toLowerCase().includes('similar candidates')) {
        return 'semantic_search';
      }
      
      if (message.toLowerCase().includes('resume') || 
          message.toLowerCase().includes('parse') || 
          message.toLowerCase().includes('upload')) {
        return 'resume_processor';
      }
      
      if (message.toLowerCase().includes('test') || 
          message.toLowerCase().includes('assessment') ||
          message.toLowerCase().includes('evaluate') ||
          message.toLowerCase().includes('generate test')) {
        return 'testing_assessment';
      }
      
      if (message.toLowerCase().includes('analytics') || 
          message.toLowerCase().includes('insights') ||
          message.toLowerCase().includes('metrics') ||
          message.toLowerCase().includes('performance') ||
          message.toLowerCase().includes('trends') ||
          message.toLowerCase().includes('report')) {
        return 'analytics_insights';
      }
      
      if (message.toLowerCase().includes('pipeline') || 
          message.toLowerCase().includes('move candidate') ||
          message.toLowerCase().includes('stage') ||
          message.toLowerCase().includes('conversion')) {
        return 'application_pipeline';
      }
      
      if (message.toLowerCase().includes('employee') || 
          message.toLowerCase().includes('attendance') ||
          message.toLowerCase().includes('department') ||
          message.toLowerCase().includes('clock in') ||
          message.toLowerCase().includes('clock out')) {
        return 'hrm_management';
      }
      
      if (message.toLowerCase().includes('create job') || 
          message.toLowerCase().includes('job posting') ||
          message.toLowerCase().includes('job description') ||
          message.toLowerCase().includes('need a job') ||
          message.toLowerCase().includes('post a job') ||
          message.toLowerCase().includes('generate job') ||
          message.toLowerCase().includes('add job') ||
          message.toLowerCase().includes('hire for') ||
          message.toLowerCase().includes('hiring')) {
        return 'job_management';
      }
      
      if (message.toLowerCase().includes('candidate') || 
          message.toLowerCase().includes('find') || 
          message.toLowerCase().includes('search') ||
          message.toLowerCase().includes('skill')) {
        return 'candidate_search';
      }
      
      return 'general'; // Default fallback

    } catch (error) {
      console.error('Error classifying intent:', error);
      return 'general'; // Default fallback
    }
  }

  async getAgentCapabilities(): Promise<{ name: string; description: string }[]> {
    const capabilities = [];
    
    for (const [key, agent] of this.agents) {
      capabilities.push({
        name: agent.getName(),
        description: agent.getDescription(),
      });
    }
    
    return capabilities;
  }

  async processWithSpecificAgent(agentType: string, message: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const agent = this.agents.get(agentType);
    
    if (!agent) {
      return {
        success: false,
        output: "",
        error: `Agent type '${agentType}' not found`,
      };
    }

    return await agent.execute(message, sessionId);
  }

  getAvailableAgents(): string[] {
    return Array.from(this.agents.keys());
  }
}
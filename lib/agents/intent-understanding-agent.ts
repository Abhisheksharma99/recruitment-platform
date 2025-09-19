import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";

export interface IntentAnalysisResult {
  intent: string;
  confidence: number;
  requiredInfo: string[];
  missingInfo: string[];
  suggestedAction: string;
  shouldProceed: boolean;
  clarificationNeeded?: string;
  reasoning: string;
}

export class IntentUnderstandingAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are an Intent Understanding Agent for a recruitment platform. Your role is to analyze user queries and determine their intent, required information, and appropriate actions.

Your capabilities include:
1. Analyzing user messages to understand intent
2. Determining confidence levels for intent classification
3. Identifying missing information needed to fulfill requests
4. Suggesting appropriate actions based on intent analysis
5. Providing clarification when requests are unclear

Current tenant: ${tenantId}
Current user: ${userId}
`;

    const config: SimpleAgentConfig = {
      model,
      tools: [], // No tools needed for intent analysis
      systemPrompt,
      tenantId,
      userId,
    };

    super(config);
  }

  async execute(query: string, sessionId?: string): Promise<SimpleAgentResponse> {
    try {
      const intentAnalysis = await this.analyzeIntent(query);

      return {
        success: true,
        output: this.formatIntentResponse(intentAnalysis),
        tokensUsed: this.estimateTokenUsage(query, this.formatIntentResponse(intentAnalysis)),
      };
    } catch (error) {
      console.error('Intent understanding error:', error);
      return {
        success: false,
        output: "",
        error: `Intent analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  async analyzeIntent(query: string): Promise<IntentAnalysisResult> {
    const intentPrompt = this.createIntentAnalysisPrompt(query);

    try {
      const result = await this.model.invoke(intentPrompt);
      const response = result.content.toString();

      // Parse the JSON response
      let jsonText = response.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      const analysis = JSON.parse(jsonText);

      return {
        intent: analysis.intent || 'general_inquiry',
        confidence: Math.max(0, Math.min(100, analysis.confidence || 50)),
        requiredInfo: Array.isArray(analysis.requiredInfo) ? analysis.requiredInfo : [],
        missingInfo: Array.isArray(analysis.missingInfo) ? analysis.missingInfo : [],
        suggestedAction: analysis.suggestedAction || 'proceed_with_caution',
        shouldProceed: Boolean(analysis.shouldProceed),
        clarificationNeeded: analysis.clarificationNeeded,
        reasoning: analysis.reasoning || 'Intent analysis completed'
      };

    } catch (error) {
      console.error('Error in intent analysis:', error);

      // Fallback to keyword-based intent detection
      return this.fallbackIntentDetection(query);
    }
  }

  private createIntentAnalysisPrompt(query: string): string {
    return `
Analyze the user's query to understand their intent and determine the best course of action.

AVAILABLE INTENTS:
1. "candidate_search" - Finding candidates by skills, experience, location
2. "resume_processing" - Uploading, parsing, processing resume files
3. "resume_matching" - Matching resumes to jobs, scoring candidates
4. "job_management" - Creating jobs, generating descriptions, managing postings
5. "application_pipeline" - Managing candidate pipeline, stage movements
6. "analytics_insights" - Recruitment analytics, metrics, reports
7. "testing_assessment" - Creating tests, evaluating submissions
8. "employee_management" - HR operations, attendance, departments
9. "admin_management" - User management, company settings, system configuration
10. "scheduling" - Interview scheduling, calendar management, time coordination
11. "communication" - Messages, emails, notifications, video interviews
12. "wellbeing" - Employee wellness, pulse surveys, mental health support
13. "performance_management" - Goals, reviews, career development, performance tracking
14. "payroll_management" - Payroll processing, compensation, benefits, tax management
15. "vr_onboarding" - Virtual reality onboarding experiences and training
16. "credential_vault" - Secure credential storage, compliance, document verification
17. "time_attendance" - Time tracking, attendance, timesheets, scheduling
18. "org_chart_builder" - Organizational charts, reporting structures, hierarchy management
19. "company_data" - Company data gathering, web scraping, company information extraction
20. "general_inquiry" - General questions, unclear intent
21. "clarification_needed" - Ambiguous request requiring more information
22. "unsupported_request" - Request outside system capabilities

USER QUERY: "${query}"

Analyze this query and return JSON with the following structure:
{
  "intent": "<most likely intent from above list>",
  "confidence": <0-100 confidence score>,
  "requiredInfo": ["<info needed to execute this intent>"],
  "missingInfo": ["<info missing from the query>"],
  "shouldProceed": <true/false - whether we have enough info to proceed>,
  "suggestedAction": "<specific action to take>",
  "clarificationNeeded": "<what to ask user if clarification needed>",
  "reasoning": "<brief explanation of the analysis>"
}

ANALYSIS RULES:
1. If query mentions specific file processing, choose "resume_processing"
2. If query asks to find/search candidates, choose "candidate_search"
3. If query mentions matching resume to job, choose "resume_matching"
4. If query asks to create/manage jobs, choose "job_management"
5. If query is about pipeline/stages, choose "application_pipeline"
6. If query asks for analytics/reports, choose "analytics_insights"
7. If query mentions tests/assessments, choose "testing_assessment"
8. If query is about employees/HR, choose "employee_management"
9. If query mentions admin/users/companies/settings, choose "admin_management"
10. If query is about scheduling/calendar/interviews, choose "scheduling"
11. If query mentions messages/emails/communication, choose "communication"
12. If query is about wellness/wellbeing/mental health, choose "wellbeing"
13. If query mentions company data/information/gathering/web scraping, choose "company_data"
14. If query is vague or greeting, choose "general_inquiry"
15. IMPORTANT: Default to "general_inquiry" for most queries and set shouldProceed: true
16. Only choose "clarification_needed" if the query is completely incomprehensible
17. Only choose "unsupported_request" for clearly harmful or non-business requests

CONFIDENCE SCORING:
- 90-100: Very clear intent with specific keywords
- 70-89: Clear intent but some ambiguity
- 50-69: Moderate confidence, some guessing
- 30-49: Low confidence, multiple possible intents
- 0-29: Very unclear, mostly guessing

EXAMPLES:
Query: "Find React developers in San Francisco"
Intent: "candidate_search", Confidence: 95, Should Proceed: true

Query: "Upload this resume file"
Intent: "resume_processing", Confidence: 90, Should Proceed: true (agent can explain process)

Query: "Hello there"
Intent: "general_inquiry", Confidence: 95, Should Proceed: true

Query: "I need help"
Intent: "general_inquiry", Confidence: 80, Should Proceed: true

Query: "What can you do?"
Intent: "general_inquiry", Confidence: 90, Should Proceed: true

Query: "Show me candidates"
Intent: "candidate_search", Confidence: 85, Should Proceed: true

Query: "Get company details from website URL"
Intent: "company_data", Confidence: 95, Should Proceed: true

Query: "Extract company information from https://example.com"
Intent: "company_data", Confidence: 90, Should Proceed: true

Query: "gather details of hcl.com"
Intent: "company_data", Confidence: 95, Should Proceed: true

Query: "get company info for stripe.com"
Intent: "company_data", Confidence: 95, Should Proceed: true

Query: "everything about [company]"
Intent: "company_data", Confidence: 85, Should Proceed: true

IMPORTANT: Set shouldProceed: true for most business-related queries. Only set shouldProceed: false for completely incomprehensible or harmful requests.
`;
  }

  private fallbackIntentDetection(query: string): IntentAnalysisResult {
    const queryLower = query.toLowerCase();

    // Simple keyword-based fallback
    if (queryLower.includes('find') || queryLower.includes('search') || queryLower.includes('candidates')) {
      return {
        intent: 'candidate_search',
        confidence: 60,
        requiredInfo: ['search criteria'],
        missingInfo: [],
        suggestedAction: 'proceed_with_search',
        shouldProceed: true,
        reasoning: 'Fallback keyword detection for candidate search'
      };
    }

    if (queryLower.includes('resume') || queryLower.includes('upload') || queryLower.includes('parse')) {
      return {
        intent: 'resume_processing',
        confidence: 60,
        requiredInfo: ['resume file'],
        missingInfo: [],
        suggestedAction: 'explain_resume_upload_process',
        shouldProceed: true,
        clarificationNeeded: 'I can help you with resume processing. Please upload a resume file.',
        reasoning: 'Fallback keyword detection for resume processing'
      };
    }

    if (queryLower.includes('match') || queryLower.includes('analyze') || queryLower.includes('job')) {
      return {
        intent: 'resume_matching',
        confidence: 60,
        requiredInfo: ['job description', 'resume data'],
        missingInfo: [],
        suggestedAction: 'proceed_with_matching',
        shouldProceed: true,
        reasoning: 'Fallback keyword detection for resume matching'
      };
    }

    if (queryLower.includes('company') || queryLower.includes('gather') || queryLower.includes('details') ||
        queryLower.includes('.com') || queryLower.includes('hcl') || queryLower.includes('everything about') ||
        queryLower.includes('get info') || queryLower.includes('extract') || queryLower.includes('website')) {
      return {
        intent: 'company_data',
        confidence: 70,
        requiredInfo: ['company identifier'],
        missingInfo: [],
        suggestedAction: 'extract_company_data',
        shouldProceed: true,
        reasoning: 'Fallback keyword detection for company data gathering'
      };
    }

    // Default fallback - be more permissive
    return {
      intent: 'general_inquiry',
      confidence: 60,
      requiredInfo: [],
      missingInfo: [],
      suggestedAction: 'provide_general_help',
      shouldProceed: true,
      reasoning: 'Fallback general intent - will provide general assistance'
    };
  }

  private formatIntentResponse(analysis: IntentAnalysisResult): string {
    let response = `**Intent Analysis:**\n`;
    response += `- **Detected Intent:** ${analysis.intent}\n`;
    response += `- **Confidence:** ${analysis.confidence}%\n`;
    response += `- **Should Proceed:** ${analysis.shouldProceed ? 'Yes' : 'No'}\n`;

    if (analysis.requiredInfo.length > 0) {
      response += `- **Required Information:** ${analysis.requiredInfo.join(', ')}\n`;
    }

    if (analysis.missingInfo.length > 0) {
      response += `- **Missing Information:** ${analysis.missingInfo.join(', ')}\n`;
    }

    if (analysis.clarificationNeeded) {
      response += `- **Clarification Needed:** ${analysis.clarificationNeeded}\n`;
    }

    response += `- **Suggested Action:** ${analysis.suggestedAction}\n`;
    response += `- **Reasoning:** ${analysis.reasoning}`;

    return response;
  }

  getName(): string {
    return "IntentUnderstandingAgent";
  }

  getDescription(): string {
    return "Analyzes user queries to understand intent, determines required information, and suggests appropriate actions.";
  }
}
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { Tool } from "@langchain/core/tools";
import { Client } from "langsmith";
import { contextProtection } from "./context-protection";

export interface SimpleAgentConfig {
  model: ChatGoogleGenerativeAI;
  tools: Tool[];
  systemPrompt: string;
  tenantId: string;
  userId: string;
}

export interface SimpleAgentResponse {
  success: boolean;
  output: string;
  error?: string;
  toolsUsed?: string[];
  tokensUsed?: number;
  uiActions?: UIAction[];
}

export interface UIAction {
  id: string;
  type: string;
  action: {
    type: string;
    route?: string;
    searchQuery?: string;
    filters?: Record<string, any>;
    candidateId?: string;
    metadata?: Record<string, any>;
  };
  timestamp: Date;
  executed: boolean;
}

export class SimpleAgent {
  protected model: ChatGoogleGenerativeAI;
  protected tools: Tool[];
  protected toolMap: Map<string, Tool>;
  protected systemPrompt: string;
  protected tenantId: string;
  protected userId: string;
  protected langSmithClient?: Client;

  constructor(config: SimpleAgentConfig) {
    this.model = config.model;
    this.tools = config.tools || [];
    this.systemPrompt = config.systemPrompt;
    this.tenantId = config.tenantId;
    this.userId = config.userId;

    // Create tool map for easy lookup
    this.toolMap = new Map();
    this.tools?.forEach(tool => {
      if (tool && tool.name) {
        this.toolMap.set(tool.name, tool);
      }
    });

    // Initialize LangSmith client if API key is provided
    if (process.env.LANGCHAIN_API_KEY) {
      this.langSmithClient = new Client({
        apiKey: process.env.LANGCHAIN_API_KEY,
      });
    }
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const startTime = Date.now();
    const toolsUsed: string[] = [];

    try {
      // First, validate the query context
      const validation = await contextProtection.validateQuery(input);
      
      if (!validation.isValid) {
        console.log(`❌ Query blocked by context protection: ${input}`);
        return {
          success: false,
          output: contextProtection.createRejectionResponse(validation.reason, validation.suggestion),
          error: "Query outside of HR/business context"
        };
      }
      // Step 1: Determine what tools to use and their parameters  
      // Add contextual framing to the user input
      const contextualInput = contextProtection.addContextualPrompt(input, this.constructor.name);
      
      const planningPrompt = `
        ${this.systemPrompt}
        
        Available tools and their schemas:
        
        1. candidate_search: Search for candidates based on various criteria
           Parameters: {
             "query": "string (required) - Search query for candidate matching",
             "skills": ["array of strings (optional) - Required skills to filter by"],
             "experienceYears": "number (optional) - Minimum years of experience",
             "location": "string (optional) - Preferred location",
             "limit": "number (optional) - Maximum number of results to return (default: 10)"
           }
           Example: {"query": "React developer", "skills": ["React", "JavaScript"], "experienceYears": 3}
        
        2. job_search: Search for job openings in the database
           Parameters: {
             "query": "string (optional) - Search query for job matching",
             "department": "string (optional) - Department name to filter by",
             "location": "string (optional) - Job location",
             "status": "string (optional) - Job status (open, closed, paused)",
             "limit": "number (optional) - Maximum number of results to return (default: 10)"
           }
        
        3. application_search: Search for job applications and their status
           Parameters: {
             "candidateId": "string (optional) - Candidate ID to filter by",
             "jobId": "string (optional) - Job ID to filter by", 
             "status": "string (optional) - Application status",
             "limit": "number (optional) - Maximum number of results to return (default: 10)"
           }
           
        4. navigate_to_page: Navigate to a specific page in the application
           Parameters: {
             "route": "string (required) - The route to navigate to (e.g., '/admin/candidates', '/recruiter/jobs')",
             "params": "object (optional) - URL parameters to include",
             "searchQuery": "string (optional) - Search query to apply on the target page",
             "filters": "object (optional) - Filters to apply on the target page",
             "context": "string (optional) - Context about why we're navigating to this page"
           }
           
        5. show_search_results: Show search results on the appropriate page
           Parameters: {
             "searchType": "string (required) - Type of search results: 'candidates', 'jobs', 'applications', 'employees'",
             "results": "array (required) - Array of search results to display",
             "searchQuery": "string (required) - Original search query from the user",
             "filters": "object (optional) - Applied filters",
             "totalCount": "number (optional) - Total number of results found",
             "context": "string (optional) - Additional context about the search"
           }
           
        6. update_page_filters: Update the filters on the current page
           Parameters: {
             "filters": "object (required) - Filters to apply",
             "searchQuery": "string (optional) - Search query to apply",
             "sortBy": "string (optional) - Field to sort by",
             "sortOrder": "string (optional) - Sort order: 'asc' or 'desc'"
           }
        
        User Query: "${contextualInput}"
        
        Based on the user query, determine which tools to use and their parameters. 
        Make sure the parameters exactly match the expected schema for each tool.
        
        IMPORTANT: 
        - For candidate searches, always include a "query" parameter (it's required)
        - Use exact parameter names as shown in the schemas
        - Wrap string arrays in proper JSON array format
        
        Respond with ONLY a valid JSON object in this exact format:
        {
          "reasoning": "brief explanation of your plan", 
          "actions": [
            {
              "tool": "candidate_search",
              "parameters": {
                "query": "search terms here",
                "skills": ["skill1", "skill2"],
                "experienceYears": 5,
                "limit": 10
              }
            }
          ]
        }
        
        If no tools are needed, return:
        {
          "reasoning": "explanation",
          "actions": [],
          "direct_response": "your response to the user"
        }
      `;

      const planResult = await this.model.invoke(planningPrompt);
      let planText = planResult.content.toString().trim();

      // Clean up JSON response
      if (planText.startsWith('```json')) {
        planText = planText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (planText.startsWith('```')) {
        planText = planText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      let plan;
      try {
        plan = JSON.parse(planText);
      } catch (parseError) {
        // If JSON parsing fails, provide a direct response
        return {
          success: true,
          output: "I understand your request, but I'm having trouble processing it right now. Could you please rephrase your question?",
          tokensUsed: this.estimateTokenUsage(input, planText),
        };
      }

      // Step 2: Execute tools if needed
      let toolResults = [];
      if (plan.actions && Array.isArray(plan.actions) && plan.actions.length > 0) {
        for (const action of plan.actions) {
          if (!action || !action.tool) {
            console.warn('Skipping invalid action:', action);
            continue;
          }
          const tool = this.toolMap.get(action.tool);
          if (tool) {
            try {
              console.log(`Executing tool ${action.tool} with parameters:`, JSON.stringify(action.parameters, null, 2));
              
              // Try different methods to call the tool
              let result;
              let methodUsed = '';
              
              // Method 1: Try invoke with input key
              try {
                result = await tool.invoke({ input: JSON.stringify(action.parameters) });
                methodUsed = 'invoke with input key';
              } catch (error1) {
                console.log('invoke with input key failed:', error1.message);
                
                // Method 2: Try invoke directly
                try {
                  result = await tool.invoke(action.parameters);
                  methodUsed = 'invoke directly';
                } catch (error2) {
                  console.log('invoke directly failed:', error2.message);
                  
                  // Method 3: Try _call directly
                  if ('_call' in tool && typeof tool._call === 'function') {
                    result = await (tool as any)._call(action.parameters);
                    methodUsed = '_call directly';
                  } else {
                    throw new Error(`All invocation methods failed. Last error: ${error2.message}`);
                  }
                }
              }
              
              console.log(`Tool executed successfully using: ${methodUsed}`);
              toolResults.push({
                tool: action.tool,
                result: result
              });
              toolsUsed.push(action.tool);
              
            } catch (toolError) {
              console.error(`Error executing tool ${action.tool}:`, toolError);
              console.log(`Failed parameters:`, JSON.stringify(action.parameters, null, 2));
              toolResults.push({
                tool: action.tool,
                result: `Error: ${toolError instanceof Error ? toolError.message : 'Unknown error'}`
              });
            }
          }
        }
      }

      // Step 3: Generate final response
      let finalResponse;
      if (plan.direct_response) {
        finalResponse = plan.direct_response;
      } else {
        const responsePrompt = `
          ${this.systemPrompt}
          
          User Query: "${contextualInput}"
          
          Tool Results:
          ${toolResults?.map(r => r ? `${r.tool || 'unknown'}: ${r.result || 'no result'}` : 'invalid result').join('\n\n') || 'No tool results'}
          
          Based on the tool results above, provide a helpful and informative response to the user.
          Be specific and include relevant details from the results.
          If there were errors, explain them clearly and suggest alternatives.
        `;

        const responseResult = await this.model.invoke(responsePrompt);
        finalResponse = responseResult.content.toString();
      }

      // Generate UI actions based on tool results
      const uiActions = this.generateUIActions(toolResults, input);

      const endTime = Date.now();
      const processingTime = endTime - startTime;

      // Log to LangSmith if available
      if (this.langSmithClient) {
        try {
          await this.langSmithClient.createRun({
            name: this.constructor.name,
            run_type: "chain",
            inputs: { input },
            outputs: { response: finalResponse, toolsUsed },
            execution_order: 1,
            start_time: startTime,
            end_time: endTime,
            extra: {
              tenantId: this.tenantId,
              userId: this.userId,
              processingTime,
              toolsUsed,
            },
          });
        } catch (langSmithError) {
          console.error("LangSmith logging error:", langSmithError);
        }
      }

      // Sanitize the response before returning
      const sanitizedResponse = contextProtection.sanitizeResponse(finalResponse, this.constructor.name);
      
      return {
        success: true,
        output: sanitizedResponse,
        toolsUsed,
        tokensUsed: this.estimateTokenUsage(input, sanitizedResponse + JSON.stringify(plan)),
        uiActions,
      };

    } catch (error) {
      console.error(`Agent execution error:`, error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }

  protected generateUIActions(toolResults: any[], userInput: string): UIAction[] {
    const uiActions: UIAction[] = [];
    const timestamp = new Date();

    if (!toolResults || !Array.isArray(toolResults)) {
      return uiActions;
    }

    for (const toolResult of toolResults) {
      if (!toolResult || !toolResult.tool || !toolResult.result) {
        continue;
      }
      if (toolResult.tool === 'candidate_search' && toolResult.result) {
        try {
          // Parse the candidate search results
          const candidateData = JSON.parse(toolResult.result);
          
          if (candidateData?.success && candidateData?.candidates && Array.isArray(candidateData.candidates) && candidateData.candidates.length > 0) {
            // Extract search terms and filters from the user input
            const searchQuery = this.extractSearchQueryFromInput(userInput);
            const filters = this.extractFiltersFromInput(userInput, candidateData.candidates);
            
            // Create UI action to navigate to candidates page with results
            const uiAction: UIAction = {
              id: `search-navigate-${Date.now()}`,
              type: 'navigation',
              action: {
                type: 'SHOW_SEARCH_RESULTS',
                route: '/candidates',
                searchQuery: searchQuery,
                filters: filters,
                metadata: {
                  totalCount: candidateData.candidates.length,
                  timestamp: timestamp.toISOString(),
                  triggerTool: 'candidate_search'
                }
              },
              timestamp: timestamp,
              executed: false
            };
            
            uiActions.push(uiAction);
            console.log('🎯 Generated UI action for candidate search:', uiAction);
          }
        } catch (parseError) {
          console.error('Error parsing candidate search results for UI action:', parseError);
        }
      }
    }

    return uiActions;
  }

  protected extractSearchQueryFromInput(userInput: string): string {
    // Extract search terms from natural language input
    const input = userInput.toLowerCase();
    
    // Common tech skills and roles
    const techSkills = ['react', 'angular', 'vue', 'javascript', 'typescript', 'node.js', 'python', 'java', 'go', 'rust', 'docker', 'kubernetes', 'aws', 'azure', 'gcp'];
    const roleKeywords = ['developer', 'engineer', 'architect', 'manager', 'lead', 'senior', 'junior', 'frontend', 'backend', 'fullstack', 'devops'];
    
    const foundTerms = [];
    
    // Extract tech skills
    for (const skill of techSkills) {
      if (input.includes(skill)) {
        foundTerms.push(skill);
      }
    }
    
    // Extract role keywords  
    for (const role of roleKeywords) {
      if (input.includes(role)) {
        foundTerms.push(role);
      }
    }
    
    // If no specific terms found, use a simplified version of the input
    if (foundTerms.length === 0) {
      return userInput.replace(/find|search|show|get|candidates|with|experience/gi, '').trim();
    }
    
    return foundTerms.join(' ');
  }

  protected extractFiltersFromInput(userInput: string, candidates: any[]): Record<string, any> {
    const filters: Record<string, any> = {};
    const input = userInput.toLowerCase();
    
    // Extract skills from input and candidate results
    const skillTerms = ['react', 'angular', 'vue', 'javascript', 'typescript', 'node.js', 'python', 'java', 'go', 'rust'];
    const foundSkills = [];
    
    for (const skill of skillTerms) {
      if (input.includes(skill)) {
        foundSkills.push(skill);
      }
    }
    
    if (foundSkills.length > 0) {
      filters.skills = foundSkills;
    }
    
    // Extract experience level
    const expMatch = input.match(/(\d+)\+?\s*years?/);
    if (expMatch) {
      filters.minExperience = parseInt(expMatch[1]);
    }
    
    // Extract location
    const locations = ['san francisco', 'new york', 'seattle', 'austin', 'los angeles', 'boston', 'chicago'];
    for (const location of locations) {
      if (input.includes(location)) {
        filters.location = location;
        break;
      }
    }
    
    return filters;
  }

  protected estimateTokenUsage(input: string, output: string): number {
    // Rough estimation: ~4 characters per token
    const inputTokens = Math.ceil(input.length / 4);
    const outputTokens = Math.ceil(output.length / 4);
    const systemPromptTokens = Math.ceil(this.systemPrompt.length / 4);
    return inputTokens + outputTokens + systemPromptTokens + 100; // Add buffer
  }

  protected getToolSchemaInfo(tool: Tool): string {
    try {
      // Access the schema from the tool if available
      if ('schema' in tool && tool.schema) {
        const schema = tool.schema as any;
        if (schema._def && schema._def.shape) {
          const shape = schema._def.shape();
          const properties = Object.keys(shape).map(key => {
            const field = shape[key];
            const isOptional = field._def.typeName === 'ZodOptional';
            const baseType = isOptional ? field._def.innerType : field;
            const description = field._def.description || baseType._def.description || '';
            
            let type = 'unknown';
            if (baseType._def.typeName === 'ZodString') type = 'string';
            else if (baseType._def.typeName === 'ZodNumber') type = 'number';
            else if (baseType._def.typeName === 'ZodArray') type = 'array';
            else if (baseType._def.typeName === 'ZodBoolean') type = 'boolean';
            
            return `${key}${isOptional ? '?' : ''}: ${type}${description ? ` (${description})` : ''}`;
          });
          
          return `{ ${properties.join(', ')} }`;
        }
      }
      
      // Fallback for tools without accessible schema
      return 'Parameters vary by tool - check tool description';
    } catch (error) {
      return 'Schema information not available';
    }
  }

  getName(): string {
    return this.constructor.name;
  }

  getDescription(): string {
    // Extract description from system prompt or provide a generic one
    const className = this.constructor.name;

    // Create a description based on the class name
    const descriptions: Record<string, string> = {
      'CandidateSearchAgent': 'Search and find candidates based on skills, experience, and other criteria',
      'ResumeProcessorAgent': 'Process and parse resume files to extract candidate information',
      'ResumeMatchingAgent': 'Match resumes with job requirements and rank candidates',
      'GeneralAgent': 'Handle general queries and provide assistance with various tasks',
      'JobManagementAgent': 'Manage job postings, requirements, and job-related operations',
      'HRMManagementAgent': 'Handle HR management tasks including employee data and processes',
      'ApplicationPipelineAgent': 'Manage application workflows and candidate pipeline',
      'AnalyticsInsightsAgent': 'Provide analytics and insights on recruitment data',
      'TestingAssessmentAgent': 'Handle testing and assessment related operations',
      'MultiModalAgent': 'Process multiple types of content including text, documents, and media',
      'SemanticSearchAgent': 'Perform semantic search across candidates and jobs',
      'WorkflowAutomationAgent': 'Automate workflows and repetitive tasks',
      'PredictiveAnalyticsAgent': 'Provide predictive analytics and forecasting',
      'IntentUnderstandingAgent': 'Understand user intent and classify requests',
      'AdminManagementAgent': 'Handle administrative tasks and system management',
      'SchedulingAgent': 'Manage scheduling and calendar operations',
      'CommunicationAgent': 'Handle communications and messaging',
      'WellbeingAgent': 'Support employee wellbeing and health initiatives',
      'PerformanceManagementAgent': 'Manage performance reviews and evaluations',
      'PayrollManagementAgent': 'Handle payroll processing and calculations',
      'VROnboardingAgent': 'Manage VR-based onboarding experiences',
      'CredentialVaultAgent': 'Manage credentials and secure information',
      'TimeAttendanceAgent': 'Handle time tracking and attendance management',
      'OrgChartBuilderAgent': 'Build and manage organizational charts',
      'CompanyDataAgent': 'Manage company data and information'
    };

    return descriptions[className] || `AI agent specialized in ${className.replace('Agent', '').toLowerCase()} operations`;
  }
}
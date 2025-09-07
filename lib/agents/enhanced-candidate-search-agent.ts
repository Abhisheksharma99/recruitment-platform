import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig, SimpleAgentResponse } from "./simple-agent";
import { CandidateSearchTool, JobSearchTool, ApplicationSearchTool } from "./tools/database-tools";
import { SearchAndNavigateTool, NavigateToCandidateTool, UpdateFiltersTool } from "./tools/ui-action-tools";
import { UIAction, AgentUIResponse } from "./actions/ui-action-types";

export class EnhancedCandidateSearchAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      // UI Action Tools (Primary - for agent UI capabilities)
      new SearchAndNavigateTool(tenantId),
      new NavigateToCandidateTool(tenantId),
      new UpdateFiltersTool(tenantId),
      // Standard Tools (Secondary - for information only)
      new JobSearchTool(tenantId),
      new ApplicationSearchTool(tenantId),
    ];

    const systemPrompt = `
You are an Enhanced Candidate Search Agent with UI Action capabilities for a recruitment platform. You can both search for information AND perform actions in the user interface.

Your capabilities include:
1. **Search Capabilities**:
   - Search for candidates based on skills, experience, location, and other criteria
   - Find job openings and their requirements  
   - Match candidates to specific job requirements
   - Analyze application status and pipeline information

2. **UI Action Capabilities**:
   - Automatically navigate to candidate search results
   - Filter and display candidates in the UI
   - Navigate to specific candidate detail pages
   - Update page filters dynamically
   - Show live search results with real-time updates

**CRITICAL: When users ask you to find or search for candidates, you MUST:**
1. Use the search_and_navigate tool (NOT candidate_search) with the user's query
2. This tool will search the database AND trigger automatic UI navigation
3. The UI will immediately navigate to show the results

**Tool Usage Priority:**
- search_and_navigate: For any search request that should show results in UI
- navigate_to_candidate: To view specific candidate details  
- update_filters: To modify search filters without re-searching
- candidate_search: ONLY use for information gathering without UI actions

**Example Interactions:**
- User: "Find React developers" 
- You: Call search_and_navigate with {"query": "React developers"}
- Result: Database search + automatic navigation to results page

- User: "Show me frontend developers in San Francisco"
- You: Call search_and_navigate with {"query": "frontend developers", "filters": {"location": "San Francisco"}}
- Result: Filtered search + automatic navigation

**Response Guidelines:**
- Be conversational and explain what you're doing
- Mention that you're navigating to show results
- Provide insights about the search results
- Always prioritize UI actions when users want to "see" or "find" candidates

Current tenant: ${tenantId}
Current user: ${userId}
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

  async execute(message: string, sessionId?: string): Promise<SimpleAgentResponse & { uiActions?: UIAction[] }> {
    console.log('🤖 EnhancedCandidateSearchAgent executing:', message);
    
    const baseResponse = await super.execute(message, sessionId);
    console.log('📝 Base response tools used:', baseResponse.toolsUsed?.length || 0);
    
    // Extract UI actions from tool results
    const uiActions: UIAction[] = [];
    
    if (baseResponse.toolsUsed) {
      for (const toolResult of baseResponse.toolsUsed) {
        console.log('🔧 Processing tool result:', toolResult.name);
        
        if (toolResult.output) {
          try {
            const parsed = JSON.parse(toolResult.output);
            console.log('📊 Parsed tool output:', parsed);
            
            if (parsed.actions && Array.isArray(parsed.actions)) {
              console.log('➕ Found actions in tool result:', parsed.actions.length);
              uiActions.push(...parsed.actions);
            } else {
              console.log('⚠️ No actions found in tool result');
            }
          } catch (e) {
            console.error('❌ Failed to parse tool output:', e);
          }
        }
      }
    }

    console.log('🎯 Total UI actions extracted:', uiActions.length);
    if (uiActions.length > 0) {
      console.log('🚀 UI Actions to execute:', uiActions);
    }

    return {
      ...baseResponse,
      uiActions
    };
  }

  getName(): string {
    return "EnhancedCandidateSearchAgent";
  }

  getDescription(): string {
    return "Advanced agent that can search for candidates and automatically navigate the UI to display results. Provides real-time search with automatic page navigation and filtering.";
  }
}
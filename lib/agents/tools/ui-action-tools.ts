import { Tool } from "langchain/tools";
import { UIActionExecutor } from "../actions/ui-action-executor";

export class SearchAndNavigateTool extends Tool {
  name = "search_and_navigate";
  description = `Search for candidates and navigate to results page. 
  Input should be a JSON object with:
  - query: search terms for candidates (e.g., "React developers", "frontend engineers")  
  - filters: optional filters object with skills[], minExperience, location, jobId
  This tool will search candidates and automatically navigate to show results in the UI.`;
  
  private executor: UIActionExecutor;

  constructor(tenantId: string) {
    super();
    this.executor = new UIActionExecutor(tenantId);
  }

  async _call(input: string): Promise<string> {
    try {
      const { query, filters = {} } = JSON.parse(input);
      
      if (!query) {
        return JSON.stringify({ 
          error: "Search query is required" 
        });
      }

      const result = await this.executor.executeSearchAndNavigate(query, filters);
      
      if (!result.success) {
        return JSON.stringify({ 
          error: result.error || "Search failed" 
        });
      }

      // Format response for both agent message and UI actions
      const response = {
        success: true,
        message: `Found ${result.data?.totalCount || 0} candidates matching "${query}". ${result.data?.totalCount ? 'Navigating to results page...' : 'No candidates found with those criteria.'}`,
        candidates: result.data?.candidates || [],
        actions: result.actions, // This will be picked up by the enhanced agent
        metadata: {
          totalResults: result.data?.totalCount || 0,
          searchQuery: query,
          appliedFilters: filters
        }
      };
      
      console.log('🔧 SearchAndNavigateTool response:', response);
      return JSON.stringify(response);

    } catch (error) {
      return JSON.stringify({ 
        error: `Error searching candidates: ${error instanceof Error ? error.message : 'Unknown error'}` 
      });
    }
  }
}

export class NavigateToCandidateTool extends Tool {
  name = "navigate_to_candidate";
  description = `Navigate to a specific candidate's detail page.
  Input should be a JSON object with:
  - candidateId: the ID of the candidate to view
  This will automatically navigate the UI to show the candidate's details.`;
  
  private executor: UIActionExecutor;

  constructor(tenantId: string) {
    super();
    this.executor = new UIActionExecutor(tenantId);
  }

  async _call(input: string): Promise<string> {
    try {
      const { candidateId } = JSON.parse(input);
      
      if (!candidateId) {
        return JSON.stringify({ 
          error: "Candidate ID is required" 
        });
      }

      const result = await this.executor.navigateToCandidate(candidateId);
      
      if (!result.success) {
        return JSON.stringify({ 
          error: result.error || "Navigation failed" 
        });
      }

      return JSON.stringify({
        success: true,
        message: `Navigating to candidate ${candidateId}`,
        actions: result.actions
      });

    } catch (error) {
      return JSON.stringify({ 
        error: `Error navigating to candidate: ${error instanceof Error ? error.message : 'Unknown error'}` 
      });
    }
  }
}

export class UpdateFiltersTool extends Tool {
  name = "update_filters";
  description = `Update search filters on the current page.
  Input should be a JSON object with filter properties:
  - skills: array of skill names to filter by
  - minExperience: minimum years of experience
  - location: location filter  
  - jobId: specific job ID to filter applications
  This will update the current page filters without re-navigating.`;
  
  private executor: UIActionExecutor;

  constructor(tenantId: string) {
    super();
    this.executor = new UIActionExecutor(tenantId);
  }

  async _call(input: string): Promise<string> {
    try {
      const filters = JSON.parse(input);
      
      const result = await this.executor.updateFilters(filters);
      
      if (!result.success) {
        return JSON.stringify({ 
          error: result.error || "Filter update failed" 
        });
      }

      return JSON.stringify({
        success: true,
        message: `Filters updated successfully`,
        actions: result.actions,
        appliedFilters: filters
      });

    } catch (error) {
      return JSON.stringify({ 
        error: `Error updating filters: ${error instanceof Error ? error.message : 'Unknown error'}` 
      });
    }
  }
}
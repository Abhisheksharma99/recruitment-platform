import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { executeQuery } from "@/lib/db";

export interface AGUIEvent {
  id: string;
  type: 'TEXT_MESSAGE_CONTENT' | 'TOOL_CALL_START' | 'TOOL_CALL_RESULT' | 'STATE_DELTA' | 'RUN_FINISHED' | 'UI_ACTION';
  timestamp: string;
  content?: string;
  tool?: string;
  delta?: any;
  action?: {
    type: 'NAVIGATE' | 'SHOW_CANDIDATES' | 'UPDATE_FILTERS';
    payload: any;
  };
}

export class CandidateAgent {
  private model: ChatGoogleGenerativeAI;
  private tenantId: string;
  private userId: string;

  constructor(tenantId: string, userId: string) {
    this.tenantId = tenantId;
    this.userId = userId;
    
    this.model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });
  }

  async* processMessage(message: string): AsyncGenerator<AGUIEvent> {
    const sessionId = `session-${Date.now()}`;
    
    // Emit start event
    yield {
      id: `msg-${Date.now()}`,
      type: 'TEXT_MESSAGE_CONTENT',
      timestamp: new Date().toISOString(),
      content: 'Processing your request...'
    };

    try {
      // Determine intent and execute appropriate action
      if (this.isSearchQuery(message)) {
        yield* this.handleCandidateSearch(message, sessionId);
      } else {
        yield* this.handleGeneralQuery(message, sessionId);
      }

      // Emit completion event
      yield {
        id: `complete-${Date.now()}`,
        type: 'RUN_FINISHED',
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      console.error('Agent processing error:', error);
      
      yield {
        id: `error-${Date.now()}`,
        type: 'TEXT_MESSAGE_CONTENT',
        timestamp: new Date().toISOString(),
        content: 'Sorry, I encountered an error processing your request.'
      };
    }
  }

  private async* handleCandidateSearch(query: string, sessionId: string): AsyncGenerator<AGUIEvent> {
    // Emit tool start
    yield {
      id: `tool-start-${Date.now()}`,
      type: 'TOOL_CALL_START',
      timestamp: new Date().toISOString(),
      tool: 'candidate_search'
    };

    // Parse search terms
    const searchTerms = this.extractSearchTerms(query);
    
    // Search candidates
    const candidates = await this.searchCandidates(searchTerms);
    
    // Emit search results
    yield {
      id: `tool-result-${Date.now()}`,
      type: 'TOOL_CALL_RESULT', 
      timestamp: new Date().toISOString(),
      tool: 'candidate_search',
      content: JSON.stringify({
        candidates: candidates,
        totalCount: candidates.length,
        query: searchTerms
      })
    };

    // Emit UI action to navigate and show candidates
    yield {
      id: `ui-action-${Date.now()}`,
      type: 'UI_ACTION',
      timestamp: new Date().toISOString(),
      action: {
        type: 'SHOW_CANDIDATES',
        payload: {
          candidates: candidates,
          searchQuery: searchTerms.join(' '),
          totalCount: candidates.length,
          filters: this.extractFilters(query)
        }
      }
    };

    // Emit conversational response
    const responseText = `Found ${candidates.length} candidates matching "${searchTerms.join(' ')}". I'm now navigating to show you the results with detailed candidate profiles and skills.`;
    
    yield {
      id: `response-${Date.now()}`,
      type: 'TEXT_MESSAGE_CONTENT',
      timestamp: new Date().toISOString(),
      content: responseText
    };
  }

  private async* handleGeneralQuery(query: string, sessionId: string): AsyncGenerator<AGUIEvent> {
    // Use LLM for general queries
    const prompt = `
    You are a recruitment assistant. The user asked: "${query}"
    
    Provide a helpful response about recruitment, candidates, or HR-related topics.
    Keep your response conversational and actionable.
    `;

    try {
      const response = await this.model.invoke(prompt);
      
      yield {
        id: `general-response-${Date.now()}`,
        type: 'TEXT_MESSAGE_CONTENT',
        timestamp: new Date().toISOString(),
        content: response.content.toString()
      };
      
    } catch (error) {
      yield {
        id: `fallback-${Date.now()}`,
        type: 'TEXT_MESSAGE_CONTENT',
        timestamp: new Date().toISOString(),
        content: 'I can help you search for candidates, review applications, and manage your recruitment pipeline. What would you like to do?'
      };
    }
  }

  private isSearchQuery(message: string): boolean {
    const searchKeywords = [
      'find', 'search', 'show', 'get', 'candidates', 'developers', 
      'engineers', 'skills', 'experience', 'location'
    ];
    
    const lowerMessage = message.toLowerCase();
    return searchKeywords.some(keyword => lowerMessage.includes(keyword));
  }

  private extractSearchTerms(query: string): string[] {
    // Extract key search terms from natural language
    const techSkills = [
      'react', 'angular', 'vue', 'javascript', 'typescript', 'node.js', 'python',
      'java', 'go', 'rust', 'docker', 'kubernetes', 'aws', 'azure', 'gcp'
    ];
    
    const roleKeywords = [
      'developer', 'engineer', 'architect', 'manager', 'lead', 'senior',
      'junior', 'frontend', 'backend', 'fullstack', 'devops'
    ];
    
    const lowerQuery = query.toLowerCase();
    const terms: string[] = [];
    
    // Extract tech skills
    techSkills.forEach(skill => {
      if (lowerQuery.includes(skill)) {
        terms.push(skill);
      }
    });
    
    // Extract role keywords
    roleKeywords.forEach(role => {
      if (lowerQuery.includes(role)) {
        terms.push(role);
      }
    });
    
    // If no specific terms found, use the whole query
    if (terms.length === 0) {
      terms.push(query);
    }
    
    return terms;
  }

  private extractFilters(query: string): Record<string, any> {
    const filters: Record<string, any> = {};
    const lowerQuery = query.toLowerCase();
    
    // Extract location filters
    const locations = ['san francisco', 'new york', 'seattle', 'austin', 'los angeles'];
    locations.forEach(location => {
      if (lowerQuery.includes(location)) {
        filters.location = location;
      }
    });
    
    // Extract experience filters
    const expMatch = lowerQuery.match(/(\d+)\+?\s*years?/);
    if (expMatch) {
      filters.minExperience = parseInt(expMatch[1]);
    }
    
    return filters;
  }

  private async searchCandidates(searchTerms: string[]): Promise<any[]> {
    try {
      let whereConditions: string[] = [`tenant_id = $1`];
      let queryParams: any[] = [this.tenantId];
      let paramCount = 1;

      // Build search conditions
      for (const term of searchTerms) {
        paramCount++;
        whereConditions.push(`(
          LOWER(name) LIKE $${paramCount} OR 
          LOWER(email) LIKE $${paramCount} OR 
          LOWER(skills::text) LIKE $${paramCount} OR
          LOWER(location) LIKE $${paramCount}
        )`);
        queryParams.push(`%${term.toLowerCase()}%`);
      }

      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
      
      const query = `
        SELECT 
          id, name, email, phone, skills, experience, location, 
          created_at, updated_at
        FROM candidates 
        ${whereClause}
        ORDER BY created_at DESC
        LIMIT 20
      `;

      console.log('Executing candidate search:', query, queryParams);
      const result = await executeQuery(query, queryParams);

      return result.rows.map((candidate: any) => ({
        id: candidate.id,
        name: candidate.name,
        email: candidate.email,
        phone: candidate.phone,
        skills: candidate.skills || [],
        experience: candidate.experience || 0,
        location: candidate.location,
        created_at: candidate.created_at,
        updated_at: candidate.updated_at
      }));

    } catch (error) {
      console.error('Error searching candidates:', error);
      return [];
    }
  }
}
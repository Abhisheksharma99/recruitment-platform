import { UIAction, NavigationAction, CandidateSearchResult } from './ui-action-types';
import { executeQuery } from '@/lib/db';

export class UIActionExecutor {
  private tenantId: string;
  
  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  async executeSearchAndNavigate(searchQuery: string, filters: Record<string, any> = {}): Promise<{
    success: boolean;
    data?: CandidateSearchResult;
    actions: UIAction[];
    error?: string;
  }> {
    try {
      // Execute candidate search
      const searchResult = await this.searchCandidates(searchQuery, filters);
      
      // Create navigation action
      const navigationAction: NavigationAction = {
        type: 'SHOW_SEARCH_RESULTS',
        route: '/candidates',
        searchQuery,
        filters,
        metadata: {
          resultsCount: searchResult.totalCount,
          timestamp: new Date().toISOString()
        }
      };

      const uiAction: UIAction = {
        id: `search-${Date.now()}`,
        type: 'navigation',
        action: navigationAction,
        timestamp: new Date(),
        executed: false
      };

      return {
        success: true,
        data: searchResult,
        actions: [uiAction]
      };

    } catch (error) {
      console.error('Error executing search and navigate:', error);
      return {
        success: false,
        actions: [],
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async searchCandidates(searchQuery: string, filters: Record<string, any>): Promise<CandidateSearchResult> {
    let whereConditions: string[] = [`tenant_id = $1`];
    let queryParams: any[] = [this.tenantId];
    let paramCount = 1;

    // Build dynamic query based on search terms and filters
    if (searchQuery) {
      const searchTerms = searchQuery.toLowerCase().split(' ').filter(term => term.length > 0);
      
      for (const term of searchTerms) {
        paramCount++;
        whereConditions.push(`(
          LOWER(name) LIKE $${paramCount} OR 
          LOWER(email) LIKE $${paramCount} OR 
          LOWER(skills::text) LIKE $${paramCount} OR
          LOWER(location) LIKE $${paramCount}
        )`);
        queryParams.push(`%${term}%`);
      }
    }

    // Apply specific filters
    if (filters.skills && Array.isArray(filters.skills)) {
      for (const skill of filters.skills) {
        paramCount++;
        whereConditions.push(`LOWER(skills::text) LIKE $${paramCount}`);
        queryParams.push(`%${skill.toLowerCase()}%`);
      }
    }

    if (filters.minExperience) {
      paramCount++;
      whereConditions.push(`(experience >= $${paramCount} OR experience IS NULL)`);
      queryParams.push(filters.minExperience);
    }

    if (filters.location) {
      paramCount++;
      whereConditions.push(`LOWER(location) LIKE $${paramCount}`);
      queryParams.push(`%${filters.location.toLowerCase()}%`);
    }

    if (filters.jobId) {
      paramCount++;
      whereConditions.push(`id IN (
        SELECT candidate_id FROM applications WHERE job_id = $${paramCount} AND tenant_id = $1
      )`);
      queryParams.push(filters.jobId);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
    
    const query = `
      SELECT 
        id, name, email, phone, skills, experience, location, 
        created_at, updated_at
      FROM candidates 
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT 50
    `;

    const result = await executeQuery(query, queryParams);

    // Calculate match scores for candidates
    const candidates = result.rows.map((candidate: any) => {
      let matchScore = 0;
      
      if (searchQuery && candidate.skills) {
        const searchTerms = searchQuery.toLowerCase().split(' ');
        const candidateSkills = (candidate.skills || []).map((skill: string) => skill.toLowerCase());
        
        searchTerms.forEach(term => {
          if (candidateSkills.some((skill: string) => skill.includes(term))) {
            matchScore += 20;
          }
        });
      }
      
      return {
        id: candidate.id,
        name: candidate.name,
        email: candidate.email,
        phone: candidate.phone,
        skills: candidate.skills || [],
        experience: candidate.experience || 0,
        location: candidate.location,
        matchScore: Math.min(matchScore, 100),
        created_at: candidate.created_at,
        updated_at: candidate.updated_at
      };
    });

    return {
      candidates,
      totalCount: candidates.length,
      filters,
      searchQuery
    };
  }

  async navigateToCandidate(candidateId: string): Promise<{
    success: boolean;
    actions: UIAction[];
    error?: string;
  }> {
    try {
      const navigationAction: NavigationAction = {
        type: 'SHOW_CANDIDATE_DETAIL',
        route: `/candidates/${candidateId}`,
        candidateId,
        metadata: {
          timestamp: new Date().toISOString()
        }
      };

      const uiAction: UIAction = {
        id: `candidate-detail-${Date.now()}`,
        type: 'navigation',
        action: navigationAction,
        timestamp: new Date(),
        executed: false
      };

      return {
        success: true,
        actions: [uiAction]
      };

    } catch (error) {
      console.error('Error navigating to candidate:', error);
      return {
        success: false,
        actions: [],
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async updateFilters(newFilters: Record<string, any>): Promise<{
    success: boolean;
    actions: UIAction[];
    error?: string;
  }> {
    try {
      const navigationAction: NavigationAction = {
        type: 'UPDATE_FILTERS',
        filters: newFilters,
        metadata: {
          timestamp: new Date().toISOString()
        }
      };

      const uiAction: UIAction = {
        id: `update-filters-${Date.now()}`,
        type: 'filter',
        action: navigationAction,
        timestamp: new Date(),
        executed: false
      };

      return {
        success: true,
        actions: [uiAction]
      };

    } catch (error) {
      console.error('Error updating filters:', error);
      return {
        success: false,
        actions: [],
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
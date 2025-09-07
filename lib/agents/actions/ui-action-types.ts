export interface NavigationAction {
  type: 'NAVIGATE' | 'SHOW_SEARCH_RESULTS' | 'UPDATE_FILTERS' | 'SHOW_CANDIDATE_DETAIL';
  route?: string;
  params?: Record<string, any>;
  searchQuery?: string;
  filters?: Record<string, any>;
  candidateId?: string;
  metadata?: Record<string, any>;
}

export interface UIAction {
  id: string;
  type: 'navigation' | 'filter' | 'display' | 'notification';
  action: NavigationAction;
  timestamp: Date;
  executed: boolean;
}

export interface AgentUIResponse {
  message: string;
  actions?: UIAction[];
  data?: any;
  success: boolean;
}

export interface CandidateSearchResult {
  candidates: Array<{
    id: string;
    name: string;
    email: string;
    skills: string[];
    experience: number;
    location?: string;
    matchScore?: number;
    [key: string]: any;
  }>;
  totalCount: number;
  filters: Record<string, any>;
  searchQuery: string;
}
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse } from "./simple-agent";
import { executeQuery } from "@/lib/db";

export class CultureFitAgent extends SimpleAgent {
  private model: ChatGoogleGenerativeAI;
  
  constructor(tenantId: string, userId: string) {
    super(tenantId, userId);
    this.model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.3,
      apiKey: process.env.GEMINI_API_KEY,
    });
  }

  async execute(query: string, sessionId?: string): Promise<SimpleAgentResponse> {
    try {
      console.log(`CultureFitAgent executing: ${query.substring(0, 100)}...`);
      
      // Parse the query to understand the intent
      const intent = this.parseCultureFitIntent(query);
      
      switch (intent.type) {
        case 'analyze_candidate':
          return await this.analyzeCandidateCultureFit(intent);
        case 'analyze_team':
          return await this.analyzeTeamCultureFit(intent);
        case 'company_culture_assessment':
          return await this.assessCompanyCulture(intent);
        case 'culture_matching':
          return await this.performCultureMatching(intent);
        case 'culture_scoring':
          return await this.scoreCultureFit(intent);
        default:
          return await this.handleGeneralCultureQuery(query);
      }
    } catch (error) {
      console.error('CultureFitAgent execution error:', error);
      return {
        success: false,
        output: "",
        error: `Culture fit analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private parseCultureFitIntent(query: string): any {
    const queryLower = query.toLowerCase();
    
    if (queryLower.includes('analyze') && (queryLower.includes('candidate') || queryLower.includes('employee'))) {
      const candidateMatch = query.match(/(?:candidate|employee)\s+([^\s]+)/i);
      return {
        type: 'analyze_candidate',
        candidateName: candidateMatch?.[1],
        query: query
      };
    }
    
    if (queryLower.includes('team') && queryLower.includes('culture')) {
      return {
        type: 'analyze_team',
        query: query
      };
    }
    
    if (queryLower.includes('company culture') || queryLower.includes('organizational culture')) {
      return {
        type: 'company_culture_assessment',
        query: query
      };
    }
    
    if (queryLower.includes('match') || queryLower.includes('fit')) {
      return {
        type: 'culture_matching',
        query: query
      };
    }
    
    if (queryLower.includes('score') || queryLower.includes('rating')) {
      return {
        type: 'culture_scoring',
        query: query
      };
    }
    
    return {
      type: 'general',
      query: query
    };
  }

  private async analyzeCandidateCultureFit(intent: any): Promise<SimpleAgentResponse> {
    try {
      // Get candidate information
      const candidateInfo = await this.getCandidateInfo(intent.candidateName);
      
      if (!candidateInfo) {
        return {
          success: false,
          output: "",
          error: `Candidate "${intent.candidateName}" not found in the system.`
        };
      }

      // Get company culture information
      const companyInfo = await this.getCompanyCulture();

      const analysisPrompt = `
As a culture fit analysis expert, analyze the cultural alignment between this candidate and our company:

CANDIDATE PROFILE:
- Name: ${candidateInfo.name}
- Experience: ${candidateInfo.experience || 0} years
- Skills: ${candidateInfo.skills ? (Array.isArray(candidateInfo.skills) ? candidateInfo.skills.join(', ') : candidateInfo.skills) : 'Not specified'}
- Location: ${candidateInfo.location || 'Not specified'}
- Previous Experience: ${candidateInfo.experience || 0} years

COMPANY CULTURE:
${companyInfo}

ANALYSIS REQUIREMENTS:
1. Assess cultural alignment on a scale of 0-100%
2. Identify key cultural matches and potential conflicts
3. Evaluate communication style compatibility
4. Assess values alignment
5. Consider work environment preferences
6. Provide interview questions to validate culture fit
7. Suggest onboarding considerations
8. Recommend team placement strategies

Provide a comprehensive culture fit analysis with actionable insights for hiring decisions.
`;

      const response = await this.model.invoke(analysisPrompt);
      const analysis = response.content.toString();

      return {
        success: true,
        output: analysis,
        metadata: {
          analysisType: 'candidate_culture_fit',
          candidateId: candidateInfo.id,
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Candidate culture fit analysis error:', error);
      return {
        success: false,
        output: "",
        error: `Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async analyzeTeamCultureFit(intent: any): Promise<SimpleAgentResponse> {
    try {
      // Get team information
      const teamInfo = await this.getTeamInfo();
      const companyInfo = await this.getCompanyCulture();

      const analysisPrompt = `
As a team culture analysis expert, evaluate the cultural dynamics and fit within teams:

TEAM INFORMATION:
${teamInfo}

COMPANY CULTURE:
${companyInfo}

ANALYSIS REQUEST: ${intent.query}

Please provide:
1. Team cultural dynamics assessment
2. Diversity and inclusion analysis
3. Communication patterns evaluation
4. Collaboration effectiveness
5. Cultural strengths and improvement areas
6. Recommendations for team building
7. Hiring recommendations to improve team culture
8. Strategies to address cultural gaps

Focus on actionable insights for improving team performance and satisfaction.
`;

      const response = await this.model.invoke(analysisPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'team_culture_fit',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Team culture analysis error:', error);
      return {
        success: false,
        output: "",
        error: `Team analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async assessCompanyCulture(intent: any): Promise<SimpleAgentResponse> {
    try {
      // Get comprehensive company data
      const companyInfo = await this.getCompanyCulture();
      const employeeData = await this.getEmployeeFeedback();

      const assessmentPrompt = `
As a organizational culture expert, provide a comprehensive assessment of our company culture:

COMPANY INFORMATION:
${companyInfo}

EMPLOYEE FEEDBACK DATA:
${employeeData}

ASSESSMENT REQUEST: ${intent.query}

Please provide:
1. Overall culture health score (0-100%)
2. Key cultural strengths and pillars
3. Areas needing improvement
4. Cultural evolution recommendations
5. Benchmarking against industry standards
6. Action plan for culture enhancement
7. Metrics to track cultural progress
8. Leadership development recommendations

Focus on data-driven insights and practical implementation strategies.
`;

      const response = await this.model.invoke(assessmentPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'company_culture_assessment',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Company culture assessment error:', error);
      return {
        success: false,
        output: "",
        error: `Assessment failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async performCultureMatching(intent: any): Promise<SimpleAgentResponse> {
    try {
      // Get candidates and company culture
      const candidates = await this.getCandidatesForMatching();
      const companyInfo = await this.getCompanyCulture();

      const matchingPrompt = `
As a culture matching specialist, match candidates with our company culture:

COMPANY CULTURE:
${companyInfo}

CANDIDATES TO EVALUATE:
${candidates.slice(0, 10).map((candidate, index) => `
${index + 1}. ${candidate.name}
   - Experience: ${candidate.experience || 0} years
   - Skills: ${candidate.skills ? (Array.isArray(candidate.skills) ? candidate.skills.join(', ') : candidate.skills) : 'Not specified'}
   - Location: ${candidate.location || 'Not specified'}
`).join('')}

MATCHING REQUEST: ${intent.query}

Please provide:
1. Culture fit score (0-100%) for each candidate
2. Ranking from best to worst cultural fit
3. Specific reasons for each ranking
4. Red flags or concerns for any candidates
5. Interview focus areas for culture validation
6. Onboarding recommendations for top matches
7. Team placement suggestions

Format as a structured ranking with clear reasoning.
`;

      const response = await this.model.invoke(matchingPrompt);

      return {
        success: true,
        output: response.content.toString(),
        data: {
          candidateCount: candidates.length,
          analyzedCount: Math.min(10, candidates.length)
        },
        metadata: {
          analysisType: 'culture_matching',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Culture matching error:', error);
      return {
        success: false,
        output: "",
        error: `Matching failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async scoreCultureFit(intent: any): Promise<SimpleAgentResponse> {
    try {
      const scoringPrompt = `
As a culture fit scoring expert, provide guidance on culture fit assessment and scoring:

SCORING REQUEST: ${intent.query}

Please provide:
1. Culture fit scoring methodology and framework
2. Key dimensions to evaluate
3. Scoring rubrics and criteria
4. Interview questions for each dimension
5. Reference check considerations
6. Bias mitigation strategies
7. Integration with technical assessment scores
8. Decision-making frameworks

Focus on creating fair, objective, and actionable scoring systems.
`;

      const response = await this.model.invoke(scoringPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'culture_scoring',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Culture scoring error:', error);
      return {
        success: false,
        output: "",
        error: `Scoring guidance failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async handleGeneralCultureQuery(query: string): Promise<SimpleAgentResponse> {
    try {
      const generalPrompt = `
As a culture fit and organizational culture expert, help with this query:

${query}

Provide comprehensive guidance based on best practices in:
- Culture fit assessment
- Organizational culture development
- Team dynamics and cultural alignment
- Hiring for cultural fit while maintaining diversity
- Culture change management
- Employee engagement and retention

Include specific, actionable recommendations with examples where appropriate.
`;

      const response = await this.model.invoke(generalPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'general_culture_query',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('General culture query error:', error);
      return {
        success: false,
        output: "",
        error: `Query processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async getCandidateInfo(candidateName: string | undefined): Promise<any> {
    if (!candidateName) return null;

    try {
      const result = await executeQuery(`
        SELECT 
          id, name, email, skills, location, experience,
          linkedin_url as "linkedinUrl", github_url as "githubUrl"
        FROM candidates
        WHERE tenant_id = $1 AND LOWER(name) ILIKE LOWER($2)
        ORDER BY created_at DESC
        LIMIT 1
      `, [this.tenantId, `%${candidateName}%`]);

      return result.rows.length > 0 ? result.rows[0] : null;
    } catch (error) {
      console.error('Error fetching candidate information:', error);
      return null;
    }
  }

  private async getCompanyCulture(): Promise<string> {
    try {
      // Get company values and culture information
      const result = await executeQuery(`
        SELECT name, description, values
        FROM companies 
        WHERE tenant_id = $1
        ORDER BY created_at DESC
        LIMIT 1
      `, [this.tenantId]);

      if (result.rows.length > 0) {
        const company = result.rows[0];
        return `
Company: ${company.name}
Description: ${company.description || 'Not specified'}
Core Values: ${company.values ? (Array.isArray(company.values) ? company.values.join(', ') : company.values) : 'Not specified'}
`;
      }
      
      return 'Company culture information not available. Please update company profile with values and culture details.';
    } catch (error) {
      console.error('Error fetching company culture:', error);
      return 'Company culture information not available.';
    }
  }

  private async getTeamInfo(): Promise<string> {
    try {
      const result = await executeQuery(`
        SELECT COUNT(*) as total_employees,
               COUNT(DISTINCT department) as departments,
               AVG(EXTRACT(EPOCH FROM NOW() - created_at)/(365.25*24*3600)) as avg_tenure_years
        FROM hrm_employees 
        WHERE tenant_id = $1 AND status = 'active'
      `, [this.tenantId]);

      const stats = result.rows[0];
      return `
Team Size: ${stats.total_employees} active employees
Departments: ${stats.departments} different departments
Average Tenure: ${Number(stats.avg_tenure_years || 0).toFixed(1)} years
`;
    } catch (error) {
      console.error('Error fetching team information:', error);
      return 'Team information not available.';
    }
  }

  private async getEmployeeFeedback(): Promise<string> {
    // This would integrate with employee feedback systems, pulse surveys, etc.
    // For now, return placeholder
    return 'Employee feedback data integration pending. Consider implementing pulse surveys and culture assessment tools.';
  }

  private async getCandidatesForMatching(): Promise<any[]> {
    try {
      const result = await executeQuery(`
        SELECT 
          id, name, email, skills, location, experience
        FROM candidates
        WHERE tenant_id = $1
        ORDER BY created_at DESC
        LIMIT 20
      `, [this.tenantId]);

      return result.rows;
    } catch (error) {
      console.error('Error fetching candidates:', error);
      return [];
    }
  }
}
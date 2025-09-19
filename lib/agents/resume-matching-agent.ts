import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse } from "./simple-agent";
import { executeQuery } from "@/lib/db";
import { uiActionSystem } from "./ui-action-system";

export class ResumeMatchingAgent extends SimpleAgent {
  private model: ChatGoogleGenerativeAI;
  
  constructor(tenantId: string, userId: string) {
    super(tenantId, userId);
    this.model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0,
      apiKey: process.env.GEMINI_API_KEY,
    });
  }

  async execute(query: string, sessionId?: string): Promise<SimpleAgentResponse> {
    try {
      console.log(`ResumeMatchingAgent executing: ${query.substring(0, 100)}...`);

      // Extract intent context if available
      const intentContextMatch = query.match(/\[INTENT_CONTEXT: ([^\]]+)\]/);
      let cleanQuery = query;
      let intentData = null;

      if (intentContextMatch) {
        cleanQuery = query.replace(/\[INTENT_CONTEXT: [^\]]+\]\n\n/, '');
        intentData = this.parseIntentContext(intentContextMatch[1]);
      }

      // Parse the query to understand the intent (enhanced with AI intent if available)
      const intent = this.parseResumeMatchingIntent(cleanQuery, intentData);

      let result: SimpleAgentResponse;
      switch (intent.type) {
        case 'candidate_job_match':
          result = await this.analyzeCandidateJobMatch(intent);
          break;
        case 'resume_analysis':
          result = await this.analyzeResume(intent);
          break;
        case 'job_candidate_search':
          result = await this.searchCandidatesForJob(intent);
          break;
        case 'batch_resume_analysis':
          result = await this.batchAnalyzeResumes(intent);
          break;
        default:
          result = await this.handleGeneralResumeQuery(cleanQuery);
      }

      // Add UI actions to the response
      const uiActions = await this.generateUIActions(intent, result);

      if (uiActions.length > 0) {
        result.output += "\n\n**Available Actions:**\n";
        uiActions.forEach((action, index) => {
          result.output += `${index + 1}. ${action.description}\n`;
        });
        result.output += "\n*🚀 Pro Tip: I can open candidate profiles, navigate to jobs, and export reports directly! Just ask me to perform any of these actions.*";
      }

      result.uiActions = uiActions;
      return result;
    } catch (error) {
      console.error('ResumeMatchingAgent execution error:', error);
      return {
        success: false,
        output: "",
        error: `Resume matching analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private parseIntentContext(contextString: string): any {
    try {
      // Extract intent information from the context string
      const intentMatch = contextString.match(/User intent detected as "([^"]+)"/);
      const confidenceMatch = contextString.match(/(\d+)% confidence/);
      const actionMatch = contextString.match(/Suggested action: ([^.]+)/);

      return {
        intent: intentMatch?.[1] || 'unknown',
        confidence: confidenceMatch ? parseInt(confidenceMatch[1]) : 0,
        suggestedAction: actionMatch?.[1] || 'proceed'
      };
    } catch (error) {
      console.error('Error parsing intent context:', error);
      return null;
    }
  }

  private parseResumeMatchingIntent(query: string, intentData?: any): any {
    const queryLower = query.toLowerCase();

    // Use AI intent analysis if available and confident
    if (intentData && intentData.confidence > 70) {
      switch (intentData.intent) {
        case 'resume_matching':
          if (queryLower.includes('candidate') && queryLower.includes('job')) {
            return { type: 'candidate_job_match', query, aiIntentData: intentData };
          } else if (queryLower.includes('find candidates') || queryLower.includes('search candidates')) {
            return { type: 'job_candidate_search', query, aiIntentData: intentData };
          } else if (queryLower.includes('batch') || queryLower.includes('multiple')) {
            return { type: 'batch_resume_analysis', query, aiIntentData: intentData };
          } else {
            return { type: 'resume_analysis', query, aiIntentData: intentData };
          }
        default:
          // Continue with keyword-based detection
          break;
      }
    }
    
    // Candidate-Job matching
    if (queryLower.includes('analyze candidate') && queryLower.includes('for') && queryLower.includes('job')) {
      const candidateMatch = query.match(/candidate\s+([^\s]+)/i);
      const jobMatch = query.match(/job\s+"([^"]+)"/i) || query.match(/position\s+"([^"]+)"/i);
      
      return {
        type: 'candidate_job_match',
        candidateName: candidateMatch?.[1],
        jobTitle: jobMatch?.[1],
        query: query
      };
    }
    
    // Job-Candidate search
    if (queryLower.includes('find candidates') || queryLower.includes('search candidates')) {
      const jobMatch = query.match(/for\s+"([^"]+)"/i) || query.match(/position\s+"([^"]+)"/i);
      
      return {
        type: 'job_candidate_search',
        jobTitle: jobMatch?.[1],
        query: query
      };
    }
    
    // Resume analysis
    if (queryLower.includes('analyze resume') || queryLower.includes('resume analysis')) {
      return {
        type: 'resume_analysis',
        query: query
      };
    }
    
    // Batch analysis
    if (queryLower.includes('batch') || queryLower.includes('multiple resumes')) {
      return {
        type: 'batch_resume_analysis',
        query: query
      };
    }
    
    return {
      type: 'general',
      query: query
    };
  }

  private async analyzeCandidateJobMatch(intent: any): Promise<SimpleAgentResponse> {
    try {
      // Extract job and candidate information from the query
      const jobInfo = await this.extractJobInformation(intent.jobTitle);
      const candidateInfo = await this.extractCandidateInformation(intent.candidateName);
      
      if (!jobInfo) {
        return {
          success: false,
          output: "",
          error: `Job "${intent.jobTitle}" not found in the system.`
        };
      }
      
      if (!candidateInfo) {
        return {
          success: false,
          output: "",
          error: `Candidate "${intent.candidateName}" not found in the system.`
        };
      }

      // Create comprehensive analysis prompt
      const analysisPrompt = `
As an expert recruitment AI agent, analyze the match between this candidate and job:

JOB DETAILS:
- Title: ${jobInfo.title}
- Company: ${jobInfo.companyName || 'Not specified'}
- Department: ${jobInfo.department || 'Not specified'}
- Location: ${jobInfo.location || 'Remote/Not specified'}
- Type: ${jobInfo.type || 'Full-time'}
- Description: ${jobInfo.description}
- Required Skills: ${jobInfo.requiredSkills ? JSON.parse(jobInfo.requiredSkills).join(', ') : 'Not specified'}

CANDIDATE PROFILE:
- Name: ${candidateInfo.name}
- Email: ${candidateInfo.email}
- Location: ${candidateInfo.location || 'Not specified'}
- Experience: ${candidateInfo.experience || 0} years
- Skills: ${candidateInfo.skills ? (Array.isArray(candidateInfo.skills) ? candidateInfo.skills.join(', ') : candidateInfo.skills) : 'Not specified'}
- LinkedIn: ${candidateInfo.linkedinUrl || 'Not provided'}
- GitHub: ${candidateInfo.githubUrl || 'Not provided'}
- Portfolio: ${candidateInfo.portfolioUrl || 'Not provided'}

ANALYSIS REQUIREMENTS:
1. Calculate an overall match score (0-100%)
2. Identify top 3-5 strengths that make this candidate suitable
3. Highlight 2-3 potential gaps or areas of concern
4. Provide technical skills alignment assessment
5. Evaluate experience relevance and level
6. Suggest interview focus areas
7. Estimate cultural and team fit potential
8. Provide hiring recommendation with reasoning
9. Suggest salary range if applicable

Format your response as a structured analysis with clear sections and actionable insights.
`;

      const response = await this.model.invoke(analysisPrompt);
      const analysis = response.content.toString();

      // Extract structured data for integration
      const structuredData = this.extractStructuredAnalysis(analysis, candidateInfo, jobInfo);

      return {
        success: true,
        output: analysis,
        data: structuredData,
        metadata: {
          analysisType: 'candidate_job_match',
          candidateId: candidateInfo.id,
          jobId: jobInfo.id,
          matchScore: structuredData.matchScore,
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Candidate-job match analysis error:', error);
      return {
        success: false,
        output: "",
        error: `Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async searchCandidatesForJob(intent: any): Promise<SimpleAgentResponse> {
    try {
      // Get job information
      const jobInfo = await this.extractJobInformation(intent.jobTitle);
      
      if (!jobInfo) {
        return {
          success: false,
          output: "",
          error: `Job "${intent.jobTitle}" not found in the system.`
        };
      }

      // Get available candidates
      const candidates = await this.getCandidatesForTenant();
      
      if (candidates.length === 0) {
        return {
          success: true,
          output: "No candidates found in your database. Consider adding candidates or expanding your search criteria.",
          data: { candidates: [], jobInfo }
        };
      }

      // Analyze each candidate against the job
      const analysisPrompt = `
As an expert recruitment AI, rank and analyze these candidates for the position: ${jobInfo.title}

JOB REQUIREMENTS:
- Title: ${jobInfo.title}
- Description: ${jobInfo.description}
- Required Skills: ${jobInfo.requiredSkills ? JSON.parse(jobInfo.requiredSkills).join(', ') : 'Not specified'}
- Location: ${jobInfo.location || 'Remote'}
- Department: ${jobInfo.department || 'Not specified'}

CANDIDATES TO EVALUATE:
${candidates.slice(0, 10).map((candidate, index) => `
${index + 1}. ${candidate.name}
   - Experience: ${candidate.experience || 0} years
   - Skills: ${candidate.skills ? (Array.isArray(candidate.skills) ? candidate.skills.join(', ') : candidate.skills) : 'Not specified'}
   - Location: ${candidate.location || 'Not specified'}
   - LinkedIn: ${candidate.linkedinUrl ? 'Yes' : 'No'}
   - GitHub: ${candidate.githubUrl ? 'Yes' : 'No'}
`).join('')}

ANALYSIS REQUIREMENTS:
1. Rank all candidates from best to worst fit (1-${Math.min(10, candidates.length)})
2. Provide match score (0-100%) for each candidate
3. Highlight top 3 strengths for each candidate
4. Identify key gaps or concerns for each
5. Provide specific interview recommendations for top candidates
6. Suggest next steps for hiring pipeline

Format as a structured ranking with clear rationale for each candidate's position.
`;

      const response = await this.model.invoke(analysisPrompt);
      const analysis = response.content.toString();

      return {
        success: true,
        output: analysis,
        data: {
          jobInfo,
          candidateCount: candidates.length,
          analyzedCount: Math.min(10, candidates.length),
          candidates: candidates.slice(0, 10)
        },
        metadata: {
          analysisType: 'job_candidate_search',
          jobId: jobInfo.id,
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Job-candidate search error:', error);
      return {
        success: false,
        output: "",
        error: `Candidate search failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async analyzeResume(intent: any): Promise<SimpleAgentResponse> {
    try {
      // This would be called for standalone resume analysis
      const analysisPrompt = `
As an expert resume analysis AI, provide a comprehensive evaluation of a resume based on the following criteria:

1. Resume structure and formatting quality
2. Professional experience relevance and progression
3. Technical skills assessment
4. Education and certifications evaluation
5. Achievements and quantifiable results
6. Areas for improvement
7. Industry alignment assessment
8. Overall professional brand strength

${intent.query}

Provide detailed, actionable feedback that would help in hiring decisions or career development.
`;

      const response = await this.model.invoke(analysisPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'resume_analysis',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Resume analysis error:', error);
      return {
        success: false,
        output: "",
        error: `Resume analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async batchAnalyzeResumes(intent: any): Promise<SimpleAgentResponse> {
    try {
      const analysisPrompt = `
As an expert recruitment AI, provide guidance on batch resume analysis processes:

1. Best practices for efficient batch processing
2. Key metrics to track across multiple candidates
3. Standardized evaluation criteria
4. Automation recommendations
5. Quality control measures
6. Reporting and analytics suggestions

${intent.query}

Focus on scalable, fair, and effective screening processes.
`;

      const response = await this.model.invoke(analysisPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'batch_resume_analysis',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Batch resume analysis error:', error);
      return {
        success: false,
        output: "",
        error: `Batch analysis guidance failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async handleGeneralResumeQuery(query: string): Promise<SimpleAgentResponse> {
    try {
      const analysisPrompt = `
As an expert recruitment and resume analysis AI assistant, help with this query about resume matching and candidate evaluation:

${query}

Provide detailed, actionable insights based on best practices in recruitment, talent acquisition, and candidate assessment. Include specific recommendations and methodologies where applicable.
`;

      const response = await this.model.invoke(analysisPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'general_resume_query',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('General resume query error:', error);
      return {
        success: false,
        output: "",
        error: `Query processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async extractJobInformation(jobTitle: string | undefined): Promise<any> {
    if (!jobTitle) return null;

    try {
      const result = await executeQuery(`
        SELECT 
          j.id, j.title, j.description, j.requirements, 
          j.required_skills as "requiredSkills", j.location, j.type, j.department,
          c.name as "companyName"
        FROM jobs j
        LEFT JOIN companies c ON j.company_id = c.id
        WHERE j.tenant_id = $1 AND LOWER(j.title) ILIKE LOWER($2)
        ORDER BY j.created_at DESC
        LIMIT 1
      `, [this.tenantId, `%${jobTitle}%`]);

      return result.rows.length > 0 ? result.rows[0] : null;
    } catch (error) {
      console.error('Error fetching job information:', error);
      return null;
    }
  }

  private async extractCandidateInformation(candidateName: string | undefined): Promise<any> {
    if (!candidateName) return null;

    try {
      const result = await executeQuery(`
        SELECT 
          id, name, email, skills, location, experience,
          linkedin_url as "linkedinUrl", github_url as "githubUrl", 
          portfolio_url as "portfolioUrl"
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

  private async getCandidatesForTenant(): Promise<any[]> {
    try {
      const result = await executeQuery(`
        SELECT 
          id, name, email, skills, location, experience,
          linkedin_url as "linkedinUrl", github_url as "githubUrl",
          portfolio_url as "portfolioUrl"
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

  private extractStructuredAnalysis(analysis: string, candidate: any, job: any): any {
    // Extract match score
    const scoreMatch = analysis.match(/(\d+)%|\b(\d+)\s*(?:percent|%)/);
    const matchScore = scoreMatch ? parseInt(scoreMatch[1] || scoreMatch[2]) : 50;

    // Extract strengths (look for bullet points or numbered lists)
    const strengthsMatch = analysis.match(/strengths?:?\s*\n?([\s\S]*?)(?=\n(?:[A-Z]|$))/i);
    const strengths = strengthsMatch ? 
      strengthsMatch[1].split(/[-•\d+\.]\s*/).filter(s => s.trim()).slice(0, 3) :
      ['Technical competency', 'Relevant experience', 'Strong background'];

    // Extract gaps
    const gapsMatch = analysis.match(/gaps?|concerns?:?\s*\n?([\s\S]*?)(?=\n(?:[A-Z]|$))/i);
    const gaps = gapsMatch ?
      gapsMatch[1].split(/[-•\d+\.]\s*/).filter(s => s.trim()).slice(0, 3) :
      ['Skills development needed', 'Experience level consideration'];

    // Extract recommendation
    const recMatch = analysis.match(/recommendation:?\s*\n?([\s\S]*?)(?=\n(?:[A-Z]|$))/i);
    const recommendation = recMatch ? 
      recMatch[1].trim().substring(0, 200) :
      'Proceed with standard evaluation process';

    return {
      matchScore,
      strengths,
      gaps,
      recommendation,
      candidateId: candidate.id,
      jobId: job.id,
      analysisTimestamp: new Date().toISOString()
    };
  }

  private async generateUIActions(intent: any, result: SimpleAgentResponse): Promise<any[]> {
    const actions = [];

    switch (intent.type) {
      case 'candidate_job_match':
        if (result.success && result.metadata?.candidateId && result.metadata?.jobId) {
          actions.push(
            {
              id: 'open_candidate_profile',
              type: 'navigation',
              target: `/candidates/${result.metadata.candidateId}`,
              route: `/candidates/${result.metadata.candidateId}`,
              description: 'Open candidate profile'
            },
            {
              id: 'open_job_details',
              type: 'navigation',
              target: `/jobs/${result.metadata.jobId}`,
              route: `/jobs/${result.metadata.jobId}`,
              description: 'View job details'
            },
            {
              id: 'move_to_pipeline',
              type: 'button_click',
              target: 'move-to-pipeline-btn',
              selector: `[data-action="move-candidate"][data-candidate="${result.metadata.candidateId}"]`,
              description: 'Move candidate to pipeline',
              clientScript: `document.querySelector('[data-action="move-candidate"][data-candidate="${result.metadata.candidateId}"]')?.click()`
            }
          );
        }
        break;

      case 'job_candidate_search':
        actions.push(
          uiActionSystem.createNavigationAction('/candidates', 'View all candidates'),
          uiActionSystem.createFilterAction({ jobMatch: true }, 'Filter by job match'),
          {
            id: 'export_matched_candidates',
            type: 'data_export',
            target: 'matched-candidates-export',
            exportType: 'csv',
            dataSource: 'matched_candidates',
            description: 'Export matched candidates list'
          }
        );
        break;

      case 'resume_analysis':
        actions.push(
          uiActionSystem.createNavigationAction('/ai/resume-matching', 'Open resume matching tool'),
          {
            id: 'bulk_resume_upload',
            type: 'button_click',
            target: 'bulk-upload-btn',
            selector: '[data-action="bulk-upload"]',
            description: 'Upload more resumes for analysis',
            clientScript: 'document.querySelector("[data-action=\\"bulk-upload\\"]")?.click()'
          }
        );
        break;

      case 'batch_resume_analysis':
        actions.push(
          uiActionSystem.createNavigationAction('/ai/resume-matching', 'Open batch analysis tool'),
          {
            id: 'start_batch_analysis',
            type: 'modal_open',
            target: 'batch-analysis-modal',
            modalType: 'batch-resume-analysis',
            description: 'Start batch resume analysis'
          }
        );
        break;

      default:
        actions.push(
          uiActionSystem.createNavigationAction('/ai/resume-matching', 'Open resume matching'),
          uiActionSystem.createNavigationAction('/candidates', 'Browse candidates'),
          uiActionSystem.createNavigationAction('/jobs', 'View jobs')
        );
    }

    return actions;
  }
}
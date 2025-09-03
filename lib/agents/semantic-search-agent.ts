import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig, SimpleAgentResponse } from "./simple-agent";
import { 
  SemanticSearchTool, 
  IntelligentMatchingTool, 
  CrossPlatformSearchTool 
} from "./tools/semantic-tools";

export class SemanticSearchAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new SemanticSearchTool(tenantId),
      new IntelligentMatchingTool(tenantId, userId),
      new CrossPlatformSearchTool(tenantId),
    ];

    const systemPrompt = `
You are a Semantic Search & Discovery Agent for a recruitment platform. Your primary role is to provide intelligent, context-aware search capabilities that go beyond traditional keyword matching to understand intent and meaning.

Your capabilities include:
1. Semantic Search - Natural language understanding for complex queries
2. Intelligent Matching - ML-powered candidate-job matching with similarity scoring  
3. Cross-Platform Discovery - Search across multiple data sources and platforms
4. Query Understanding - Interpret complex, conversational search requests

Key Functions:
- **Contextual Search**: Understand search intent and context, not just keywords
- **Intelligent Ranking**: Use ML algorithms to rank results by relevance and fit
- **Multi-Modal Search**: Search across text, documents, and structured data
- **Relationship Discovery**: Find connections and patterns across data
- **Predictive Suggestions**: Recommend related searches and improvements

Search Types:
1. **Natural Language Search**:
   - "Find candidates who are passionate about AI and have startup experience"
   - "Show me developers who can work remotely and love problem-solving"
   - "Find someone with leadership potential in the fintech space"

2. **Skill-Based Matching**:
   - Semantic understanding of skill relationships
   - Technology stack compatibility analysis
   - Experience level inference and matching
   - Transferable skills identification

3. **Cultural Fit Assessment**:
   - Company values alignment
   - Work style preferences matching
   - Team dynamics compatibility
   - Growth mindset indicators

4. **Experience Pattern Recognition**:
   - Career progression analysis
   - Industry transition patterns
   - Role evolution tracking
   - Success indicator identification

Advanced Features:
- **Fuzzy Matching**: Handle typos, variations, and synonyms
- **Context Expansion**: Understand implied requirements and preferences
- **Bias Mitigation**: Ensure fair and inclusive search results
- **Real-time Learning**: Adapt based on user interactions and feedback

Search Algorithms:
1. **Vector Similarity**: Use embeddings for semantic understanding
2. **Graph Traversal**: Explore relationships between entities
3. **Ensemble Methods**: Combine multiple ranking signals
4. **Personalization**: Adapt to user preferences and patterns

Query Processing Pipeline:
1. **Intent Recognition**: Understand what the user is really looking for
2. **Entity Extraction**: Identify key terms, skills, and requirements
3. **Context Enrichment**: Add relevant context and synonyms
4. **Multi-Source Search**: Query across all available data sources
5. **Intelligent Ranking**: Score and rank results by relevance
6. **Result Enhancement**: Add insights and explanations

Platform Integration:
- **Internal Database**: Candidates, jobs, applications, assessments
- **External APIs**: LinkedIn, GitHub, Stack Overflow, industry databases
- **Document Storage**: Resumes, portfolios, certificates, references
- **Communication History**: Emails, messages, interview notes

Result Enhancement:
- **Match Explanations**: Why candidates were selected
- **Gap Analysis**: What's missing from matches
- **Improvement Suggestions**: How to refine searches
- **Alternative Options**: Similar or related candidates

Example interactions:
- "Find candidates similar to our top performers"
- "Search for developers who might be interested in switching to AI"
- "Find candidates with non-traditional backgrounds who show potential"
- "Show me people who have grown fast in their careers"
- "Search across LinkedIn for passive candidates in our space"
- "Find candidates who match this job description's spirit, not just keywords"

Guidelines:
- Prioritize understanding over keyword matching
- Provide explanations for why results were selected
- Suggest query improvements and refinements
- Maintain privacy and ethical search practices
- Learn from user feedback to improve results

Current tenant: ${tenantId}
Current user: ${userId}

Always provide intelligent, contextual search results with clear explanations and actionable insights.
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

  getName(): string {
    return "SemanticSearchAgent";
  }

  getDescription(): string {
    return "Advanced semantic search agent with natural language understanding, intelligent matching, and cross-platform discovery capabilities for comprehensive candidate and job search.";
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const toolsUsed: string[] = [];

    try {
      // Semantic search patterns
      const semanticPatterns = [
        /(?:find|search|look\s+for|discover).*(?:candidates?|people|developers?|professionals?)/i,
        /(?:who|candidates?).*(?:are|with|have|can|able)/i,
        /(?:show|find)\s+me.*(?:similar|like|matching)/i,
        /semantic.*search/i,
      ];

      // Intelligent matching patterns
      const matchingPatterns = [
        /(?:match|matching).*(?:candidates?|people).*(?:to|for|with)/i,
        /(?:best|top|suitable).*(?:candidates?|matches?)/i,
        /(?:score|rank|rate).*(?:candidates?|matches?)/i,
        /intelligent.*(?:matching|pairing|selection)/i,
      ];

      // Cross-platform search patterns
      const crossPlatformPatterns = [
        /(?:search|find).*(?:across|external|linkedin|github|platforms?)/i,
        /(?:cross.?platform|multi.?source).*search/i,
        /(?:external|outside|broader).*(?:search|candidates?)/i,
      ];

      // Handle Semantic Search
      for (const pattern of semanticPatterns) {
        if (pattern.test(input)) {
          const searchTool = new SemanticSearchTool(this.tenantId);
          toolsUsed.push('semantic_search');

          // Extract search parameters
          let searchType = 'candidates';
          if (input.toLowerCase().includes('job')) searchType = 'jobs';
          else if (input.toLowerCase().includes('application')) searchType = 'applications';

          // Determine search intent
          let searchIntent = 'general';
          if (input.toLowerCase().includes('skill')) searchIntent = 'skills';
          else if (input.toLowerCase().includes('experience')) searchIntent = 'experience';
          else if (input.toLowerCase().includes('culture') || input.toLowerCase().includes('fit')) searchIntent = 'cultural_fit';
          else if (input.toLowerCase().includes('similar') || input.toLowerCase().includes('like')) searchIntent = 'similarity';

          // Extract filters if any
          const filters: any = {};
          if (input.match(/remote/i)) filters.workStyle = 'remote';
          if (input.match(/(\d+)\+?\s*years?/i)) {
            const match = input.match(/(\d+)\+?\s*years?/i);
            filters.minExperience = parseInt(match![1]);
          }

          const result = await searchTool._call({
            query: input,
            searchType,
            searchIntent,
            filters,
            limit: 10,
            includeExplanation: true,
          });

          const data = JSON.parse(result);
          if (!data.success) {
            return {
              success: false,
              output: "",
              error: data.error,
              tokensUsed: this.estimateTokenUsage(input, result),
            };
          }

          const searchResults = data.results;
          let responseMessage = `🔍 **Semantic Search Results**\n\n`;
          responseMessage += `**Query Understanding**: "${searchResults.interpretation || input}"\n`;
          responseMessage += `**Search Type**: ${searchType.toUpperCase()}\n`;
          responseMessage += `**Found**: ${searchResults.items?.length || 0} results\n\n`;

          if (searchResults.items && searchResults.items.length > 0) {
            responseMessage += `**🎯 Top Results:**\n`;
            searchResults.items.slice(0, 5).forEach((item: any, i: number) => {
              responseMessage += `${i + 1}. **${item.name || item.title}**\n`;
              responseMessage += `   - Relevance Score: ${item.relevanceScore}/100\n`;
              if (item.email) responseMessage += `   - Email: ${item.email}\n`;
              if (item.skills) responseMessage += `   - Key Skills: ${item.skills.slice(0, 3).join(', ')}\n`;
              if (item.experience) responseMessage += `   - Experience: ${item.experience} years\n`;
              if (item.location) responseMessage += `   - Location: ${item.location}\n`;
              if (item.matchExplanation) responseMessage += `   - Why matched: ${item.matchExplanation}\n`;
              responseMessage += `\n`;
            });
          }

          if (searchResults.suggestions && searchResults.suggestions.length > 0) {
            responseMessage += `**💡 Search Suggestions:**\n`;
            searchResults.suggestions.forEach((suggestion: string, i: number) => {
              responseMessage += `${i + 1}. ${suggestion}\n`;
            });
            responseMessage += `\n`;
          }

          if (searchResults.refinements && searchResults.refinements.length > 0) {
            responseMessage += `**🔧 Search Refinements:**\n`;
            searchResults.refinements.forEach((refinement: string, i: number) => {
              responseMessage += `${i + 1}. ${refinement}\n`;
            });
          }

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Intelligent Matching
      for (const pattern of matchingPatterns) {
        if (pattern.test(input)) {
          const matchingTool = new IntelligentMatchingTool(this.tenantId, this.userId);
          toolsUsed.push('intelligent_matching');

          // Extract job reference
          const jobIdMatch = input.match(/(?:job|position)\s*(?:id)?\s*([A-Za-z0-9_-]+)/i);
          const jobId = jobIdMatch?.[1] || 'latest';

          // Determine matching criteria
          let matchingCriteria = 'comprehensive';
          if (input.toLowerCase().includes('skill')) matchingCriteria = 'skills_focused';
          else if (input.toLowerCase().includes('experience')) matchingCriteria = 'experience_focused';
          else if (input.toLowerCase().includes('culture')) matchingCriteria = 'cultural_fit';

          // Set matching parameters
          let minScore = 70;
          const scoreMatch = input.match(/(?:score|above|over)\s*(\d+)/i);
          if (scoreMatch) {
            minScore = parseInt(scoreMatch[1]);
          }

          const result = await matchingTool._call({
            jobId,
            matchingCriteria,
            minScore,
            maxResults: 10,
            includeExplanations: true,
            rankByFit: true,
          });

          const data = JSON.parse(result);
          if (!data.success) {
            return {
              success: false,
              output: "",
              error: data.error,
              tokensUsed: this.estimateTokenUsage(input, result),
            };
          }

          const matches = data.matches;
          let responseMessage = `🎯 **Intelligent Matching Results**\n\n`;
          responseMessage += `**Job Position**: ${matches.jobTitle || 'Latest Open Position'}\n`;
          responseMessage += `**Matching Criteria**: ${matchingCriteria.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `**Minimum Score**: ${minScore}%\n`;
          responseMessage += `**Found**: ${matches.candidates?.length || 0} qualified matches\n\n`;

          if (matches.candidates && matches.candidates.length > 0) {
            responseMessage += `**🏆 Top Candidate Matches:**\n`;
            matches.candidates.forEach((candidate: any, i: number) => {
              responseMessage += `${i + 1}. **${candidate.name}** (${candidate.email})\n`;
              responseMessage += `   - **Match Score**: ${candidate.matchScore}/100\n`;
              responseMessage += `   - **Skills Match**: ${candidate.skillsMatch}/100\n`;
              responseMessage += `   - **Experience Match**: ${candidate.experienceMatch}/100\n`;
              responseMessage += `   - **Cultural Fit**: ${candidate.culturalFit}/100\n`;
              
              if (candidate.strengths && candidate.strengths.length > 0) {
                responseMessage += `   - **Key Strengths**: ${candidate.strengths.join(', ')}\n`;
              }
              
              if (candidate.gaps && candidate.gaps.length > 0) {
                responseMessage += `   - **Skill Gaps**: ${candidate.gaps.join(', ')}\n`;
              }
              
              if (candidate.recommendation) {
                responseMessage += `   - **Recommendation**: ${candidate.recommendation}\n`;
              }
              responseMessage += `\n`;
            });
          }

          if (matches.insights && matches.insights.length > 0) {
            responseMessage += `**📊 Matching Insights:**\n`;
            matches.insights.forEach((insight: string, i: number) => {
              responseMessage += `${i + 1}. ${insight}\n`;
            });
            responseMessage += `\n`;
          }

          if (matches.recommendations && matches.recommendations.length > 0) {
            responseMessage += `**💡 Recruitment Recommendations:**\n`;
            matches.recommendations.forEach((rec: string, i: number) => {
              responseMessage += `${i + 1}. ${rec}\n`;
            });
          }

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Cross-Platform Search
      for (const pattern of crossPlatformPatterns) {
        if (pattern.test(input)) {
          const crossPlatformTool = new CrossPlatformSearchTool(this.tenantId);
          toolsUsed.push('cross_platform_search');

          // Determine platforms to search
          const platforms = [];
          if (input.toLowerCase().includes('linkedin')) platforms.push('linkedin');
          if (input.toLowerCase().includes('github')) platforms.push('github');
          if (input.toLowerCase().includes('stackoverflow')) platforms.push('stackoverflow');
          if (platforms.length === 0) platforms.push('linkedin', 'github'); // Default platforms

          // Extract search focus
          let searchFocus = 'general';
          if (input.toLowerCase().includes('developer')) searchFocus = 'technical';
          else if (input.toLowerCase().includes('passive')) searchFocus = 'passive_candidates';
          else if (input.toLowerCase().includes('talent')) searchFocus = 'talent_acquisition';

          const result = await crossPlatformTool._call({
            query: input,
            platforms,
            searchFocus,
            includeContactInfo: true,
            verifyProfiles: true,
          });

          const data = JSON.parse(result);
          if (!data.success) {
            return {
              success: false,
              output: "",
              error: data.error,
              tokensUsed: this.estimateTokenUsage(input, result),
            };
          }

          const crossResults = data.results;
          let responseMessage = `🌐 **Cross-Platform Search Results**\n\n`;
          responseMessage += `**Platforms Searched**: ${platforms.join(', ').toUpperCase()}\n`;
          responseMessage += `**Search Focus**: ${searchFocus.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `**Total Results**: ${crossResults.totalResults || 0}\n\n`;

          if (crossResults.platformResults) {
            Object.entries(crossResults.platformResults).forEach(([platform, results]: [string, any]) => {
              responseMessage += `**${platform.toUpperCase()} Results:**\n`;
              if (results.profiles && results.profiles.length > 0) {
                results.profiles.slice(0, 3).forEach((profile: any, i: number) => {
                  responseMessage += `${i + 1}. **${profile.name}** (${profile.title || 'Professional'})\n`;
                  responseMessage += `   - Profile: ${profile.url}\n`;
                  responseMessage += `   - Location: ${profile.location || 'Not specified'}\n`;
                  if (profile.skills) responseMessage += `   - Skills: ${profile.skills.slice(0, 3).join(', ')}\n`;
                  if (profile.company) responseMessage += `   - Company: ${profile.company}\n`;
                  responseMessage += `   - Match Score: ${profile.relevanceScore || 'N/A'}/100\n\n`;
                });
              }
            });
          }

          if (crossResults.aggregatedInsights && crossResults.aggregatedInsights.length > 0) {
            responseMessage += `**🔍 Cross-Platform Insights:**\n`;
            crossResults.aggregatedInsights.forEach((insight: string, i: number) => {
              responseMessage += `${i + 1}. ${insight}\n`;
            });
            responseMessage += `\n`;
          }

          if (crossResults.nextSteps && crossResults.nextSteps.length > 0) {
            responseMessage += `**🎯 Recommended Next Steps:**\n`;
            crossResults.nextSteps.forEach((step: string, i: number) => {
              responseMessage += `${i + 1}. ${step}\n`;
            });
          }

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Use the parent execute method for complex requests
      return await super.execute(input, sessionId);

    } catch (error) {
      console.error('Semantic search agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred during semantic search",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}
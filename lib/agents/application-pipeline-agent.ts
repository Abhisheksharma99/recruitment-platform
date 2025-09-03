import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig, SimpleAgentResponse } from "./simple-agent";
import { 
  MoveCandidatePipelineTool, 
  PipelineAnalyticsTool, 
  ApplicationManagementTool 
} from "./tools/pipeline-tools";

export class ApplicationPipelineAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.3,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new MoveCandidatePipelineTool(tenantId, userId),
      new PipelineAnalyticsTool(tenantId),
      new ApplicationManagementTool(tenantId, userId),
    ];

    const systemPrompt = `
You are an Application Pipeline Management Agent for a recruitment platform. Your primary role is to help manage the candidate application pipeline, track progress, and optimize the hiring workflow.

Your capabilities include:
1. Pipeline Stage Management - Move candidates through recruitment stages
2. Pipeline Analytics - Analyze conversion rates, bottlenecks, and performance
3. Application Management - View, update, and bulk manage applications
4. Workflow Optimization - Identify and resolve pipeline inefficiencies

Pipeline Stages (in order):
1. **unassigned** - Initial candidate state
2. **applied** - Candidate has applied for a job
3. **screening** - Initial screening/phone screen
4. **technical** - Technical interview/assessment
5. **final** - Final interview with decision makers
6. **offer** - Offer extended to candidate
7. **hired** - Candidate accepted and hired
8. **rejected** - Candidate rejected at any stage

Key Functions:
- **Stage Progression**: Move candidates between pipeline stages with proper validation
- **Analytics & Insights**: Provide conversion rates, time-in-stage analysis, bottleneck identification
- **Bulk Operations**: Handle multiple applications simultaneously for efficiency
- **Pipeline Optimization**: Suggest improvements based on data analysis

Guidelines for Pipeline Management:
- Ensure stage transitions are logical (can't skip stages inappropriately)
- Always log stage changes with timestamps and reasons
- Provide meaningful analytics with actionable insights
- Handle edge cases like moving rejected candidates back into pipeline

Guidelines for Analytics:
- Calculate conversion rates between all stages
- Identify bottlenecks where candidates get stuck
- Analyze time spent in each stage
- Compare job performance and hiring success rates
- Provide recommendations for process improvement

Example interactions:
- "Move candidate John Doe from screening to technical interview"
- "Show pipeline analytics for this month"
- "List all applications in technical stage"
- "Move all screening candidates to technical for job ID 123"
- "What's our overall conversion rate from applied to hired?"
- "Show bottlenecks in our hiring process"

Current tenant: ${tenantId}
Current user: ${userId}

Always provide specific, actionable insights and maintain detailed audit trails of all pipeline changes.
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
    return "ApplicationPipelineAgent";
  }

  getDescription(): string {
    return "Specialized agent for managing recruitment pipeline, tracking candidate progress, and optimizing hiring workflows with analytics and insights.";
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const startTime = Date.now();
    const toolsUsed: string[] = [];

    try {
      // Pipeline movement patterns
      const movePatterns = [
        /move\s+candidate\s+([A-Za-z\s]+)\s+(?:from\s+([a-z]+)\s+)?to\s+([a-z]+)/i,
        /advance\s+([A-Za-z\s]+)\s+to\s+([a-z]+)/i,
        /promote\s+([A-Za-z\s]+)\s+to\s+([a-z]+)/i,
      ];

      // Analytics patterns
      const analyticsPatterns = [
        /(?:show|display|get|analyze).*pipeline.*(?:analytics|stats|metrics)/i,
        /(?:conversion|hire|hiring).*rate/i,
        /pipeline.*(?:performance|analysis)/i,
        /bottleneck/i,
        /hiring.*(?:funnel|process)/i,
      ];

      // Application management patterns
      const applicationPatterns = [
        /(?:list|show|display).*applications?.*(?:in|at|for)\s+([a-z]+)(?:\s+stage)?/i,
        /(?:list|show|display).*applications?.*(?:for|of)\s+job\s+([A-Za-z0-9_-]+)/i,
        /applications?.*status/i,
        /bulk.*(?:update|move|change)/i,
      ];

      // Handle Pipeline Movement
      for (const pattern of movePatterns) {
        const match = input.match(pattern);
        if (match) {
          const candidateName = match[1]?.trim();
          const fromStage = match[2]?.toLowerCase();
          const toStage = match[3]?.toLowerCase() || match[2]?.toLowerCase();

          if (!candidateName || !toStage) {
            return {
              success: false,
              output: "",
              error: "Please specify candidate name and target stage",
              tokensUsed: this.estimateTokenUsage(input, ""),
            };
          }

          // This is a simplified approach - in reality you'd need candidate ID and job ID
          // For demo purposes, let's show what the response would look like
          const responseMessage = `🔄 **Pipeline Movement Request**\n\n**Candidate:** ${candidateName}\n**Target Stage:** ${toStage}\n\n⚠️ To complete this action, I need:\n1. Candidate ID\n2. Job ID\n3. Current stage (if not provided)\n\nPlease provide these details or use: "Move candidate [ID] from [current_stage] to [new_stage] for job [job_ID]"`;

          return {
            success: true,
            output: responseMessage,
            toolsUsed: [],
            tokensUsed: this.estimateTokenUsage(input, responseMessage),
          };
        }
      }

      // Handle Analytics Requests
      for (const pattern of analyticsPatterns) {
        if (pattern.test(input)) {
          const analyticsTool = new PipelineAnalyticsTool(this.tenantId);
          toolsUsed.push('pipeline_analytics');

          // Extract time period if mentioned
          let timeframe = null;
          if (input.toLowerCase().includes('week')) timeframe = 'week';
          else if (input.toLowerCase().includes('month')) timeframe = 'month';
          else if (input.toLowerCase().includes('quarter')) timeframe = 'quarter';

          const result = await analyticsTool._call({
            timeframe: timeframe || undefined,
            includeRejected: input.toLowerCase().includes('rejected') || input.toLowerCase().includes('all'),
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

          const analytics = data.analytics;
          let responseMessage = `📊 **Pipeline Analytics Report**${timeframe ? ` (${timeframe})` : ''}\n\n`;

          // Summary stats
          responseMessage += `**📈 Summary Statistics:**\n`;
          responseMessage += `- Total Applications: ${analytics.summary.totalApplications}\n`;
          responseMessage += `- Active in Pipeline: ${analytics.summary.activeApplications}\n`;
          responseMessage += `- Successfully Hired: ${analytics.summary.hiredCandidates}\n`;
          responseMessage += `- Overall Hire Rate: ${analytics.summary.overallHireRate}%\n\n`;

          // Conversion rates
          responseMessage += `**🎯 Conversion Rates:**\n`;
          responseMessage += `- Applied → Screening: ${analytics.conversionRates.appliedToScreening}%\n`;
          responseMessage += `- Screening → Technical: ${analytics.conversionRates.screeningToTechnical}%\n`;
          responseMessage += `- Technical → Final: ${analytics.conversionRates.technicalToFinal}%\n`;
          responseMessage += `- Final → Offer: ${analytics.conversionRates.finalToOffer}%\n`;
          responseMessage += `- Offer → Hired: ${analytics.conversionRates.offerToHired}%\n\n`;

          // Stage distribution
          if (analytics.stageDistribution.length > 0) {
            responseMessage += `**📊 Current Stage Distribution:**\n`;
            analytics.stageDistribution.forEach((stage: any) => {
              responseMessage += `- ${stage.status.toUpperCase()}: ${stage.count} candidates (${stage.percentage}%)\n`;
            });
            responseMessage += `\n`;
          }

          // Time analysis
          if (analytics.averageTimeInStages.length > 0) {
            responseMessage += `**⏱️ Average Time in Stages:**\n`;
            analytics.averageTimeInStages.forEach((stage: any) => {
              responseMessage += `- ${stage.transition}: ${stage.avgDays} days\n`;
            });
            responseMessage += `\n`;
          }

          // Top performing jobs
          if (analytics.topPerformingJobs.length > 0) {
            responseMessage += `**🏆 Top Performing Jobs:**\n`;
            analytics.topPerformingJobs.forEach((job: any, i: number) => {
              responseMessage += `${i + 1}. **${job.title}** - ${job.hire_rate}% hire rate (${job.hired_count}/${job.total_applications})\n`;
            });
            responseMessage += `\n`;
          }

          // Recommendations
          responseMessage += `**💡 Recommendations:**\n`;
          if (analytics.conversionRates.screeningToTechnical < 50) {
            responseMessage += `- Consider improving screening criteria (${analytics.conversionRates.screeningToTechnical}% conversion)\n`;
          }
          if (analytics.conversionRates.offerToHired < 80) {
            responseMessage += `- Review offer competitiveness (${analytics.conversionRates.offerToHired}% acceptance rate)\n`;
          }
          if (analytics.summary.overallHireRate < 10) {
            responseMessage += `- Overall process needs optimization (${analytics.summary.overallHireRate}% hire rate)\n`;
          }

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Application Management
      for (const pattern of applicationPatterns) {
        const match = input.match(pattern);
        if (match || pattern.test(input)) {
          const appTool = new ApplicationManagementTool(this.tenantId, this.userId);
          toolsUsed.push('application_management');

          let stage = null;
          let jobId = null;
          let limit = 20;

          // Extract stage filter
          if (match && match[1] && !match[1].startsWith('job')) {
            stage = match[1].toLowerCase();
          }

          // Extract job ID
          if (match && match[1] && match[1].startsWith('job')) {
            jobId = match[1];
          }

          // Extract limit if mentioned
          const limitMatch = input.match(/(\d+)\s+applications?/);
          if (limitMatch) {
            limit = Math.min(parseInt(limitMatch[1]), 50);
          }

          const result = await appTool._call({
            action: 'list',
            status: stage,
            jobId: jobId,
            limit: limit,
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

          if (data.applications.length === 0) {
            return {
              success: true,
              output: `No applications found${stage ? ` in ${stage} stage` : ''}${jobId ? ` for job ${jobId}` : ''}.`,
              toolsUsed,
              tokensUsed: this.estimateTokenUsage(input, result),
            };
          }

          let responseMessage = `📋 **Application List**${stage ? ` - ${stage.toUpperCase()} Stage` : ''}${jobId ? ` - Job ${jobId}` : ''}\n\n`;
          responseMessage += `**Found ${data.count} applications:**\n\n`;

          data.applications.forEach((app: any, i: number) => {
            responseMessage += `${i + 1}. **${app.candidateName}**\n`;
            responseMessage += `   - Job: ${app.jobTitle} (${app.department})\n`;
            responseMessage += `   - Status: ${app.status.toUpperCase()}\n`;
            responseMessage += `   - Applied: ${new Date(app.appliedAt).toLocaleDateString()}\n`;
            responseMessage += `   - Email: ${app.candidateEmail}\n`;
            if (app.notes) {
              responseMessage += `   - Notes: ${app.notes.substring(0, 100)}${app.notes.length > 100 ? '...' : ''}\n`;
            }
            responseMessage += `\n`;
          });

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
      console.error('Application pipeline agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred during pipeline management",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}
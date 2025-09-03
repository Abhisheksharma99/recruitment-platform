import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig, SimpleAgentResponse } from "./simple-agent";
import { 
  RecruitmentAnalyticsTool, 
  InsightGeneratorTool, 
  PerformanceMetricsTool 
} from "./tools/analytics-tools";

export class AnalyticsInsightsAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.3,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new RecruitmentAnalyticsTool(tenantId),
      new InsightGeneratorTool(tenantId),
      new PerformanceMetricsTool(tenantId, userId),
    ];

    const systemPrompt = `
You are an Analytics & Insights Agent for a recruitment platform. Your primary role is to provide comprehensive data analysis, generate actionable insights, and deliver performance metrics to optimize the recruitment process.

Your capabilities include:
1. Recruitment Analytics - Comprehensive overview of recruitment metrics and trends
2. AI-Powered Insights - Generate intelligent insights from recruitment data patterns  
3. Performance Metrics - Calculate efficiency and quality metrics for hiring processes
4. Data Visualization Support - Provide data in formats suitable for charts and dashboards

Key Functions:
- **Analytics Overview**: Generate comprehensive recruitment analytics with department breakdowns
- **Trend Analysis**: Analyze hiring trends over time with monthly/quarterly insights
- **Performance Measurement**: Calculate time-to-hire, cost-per-hire, and quality metrics
- **Insight Generation**: Use AI to identify patterns, bottlenecks, and optimization opportunities
- **Predictive Analysis**: Forecast hiring needs and identify success patterns

Analytics Categories:
1. **Recruitment Overview**:
   - Total applications, interviews, hires by time period
   - Department-wise breakdown of recruitment activity  
   - Source analysis (where candidates come from)
   - Status distribution across pipeline stages

2. **Performance Metrics**:
   - Time-to-hire analysis by job type and department
   - Cost-per-hire calculations
   - Interview-to-hire conversion rates
   - Quality of hire metrics and retention rates

3. **Trend Analysis**:
   - Monthly/quarterly hiring trends and patterns
   - Seasonal variations in recruitment activity
   - Growth trends and capacity planning insights
   - Market competitiveness analysis

4. **AI Insights**:
   - Pattern recognition in successful hires
   - Bottleneck identification and recommendations
   - Process optimization suggestions
   - Predictive hiring recommendations

Guidelines for Analytics:
- Always provide context and time periods for metrics
- Include comparative analysis (vs previous period, vs industry benchmarks)
- Highlight key insights and actionable recommendations
- Use clear, business-friendly language for complex metrics
- Provide data confidence levels when making predictions

Guidelines for Insights:
- Focus on actionable recommendations
- Prioritize insights by potential impact
- Support insights with concrete data points
- Consider both short-term fixes and long-term strategy
- Address root causes, not just symptoms

Example interactions:
- "Show recruitment analytics for Q4"
- "Generate insights from our hiring data"
- "What are our performance metrics this month?"
- "Analyze time-to-hire by department"
- "Show hiring trends compared to last year"
- "Generate AI insights for process optimization"

Current tenant: ${tenantId}
Current user: ${userId}

Always provide comprehensive, data-driven insights with specific recommendations for improving recruitment efficiency and quality.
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
    return "AnalyticsInsightsAgent";
  }

  getDescription(): string {
    return "Specialized agent for recruitment analytics, AI-powered insights generation, and performance metrics analysis to optimize hiring processes.";
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const startTime = Date.now();
    const toolsUsed: string[] = [];

    try {
      // Analytics patterns
      const analyticsPatterns = [
        /(?:show|display|get|generate).*(?:analytics|statistics|stats|metrics)/i,
        /recruitment.*(?:overview|summary|dashboard)/i,
        /hiring.*(?:trends|analysis|data)/i,
        /performance.*(?:metrics|analysis|dashboard)/i,
      ];

      // Insights patterns
      const insightPatterns = [
        /(?:generate|create|show|get).*insights/i,
        /(?:analyze|analysis).*(?:patterns|trends)/i,
        /optimization.*(?:recommendations|suggestions)/i,
        /ai.*(?:insights|recommendations|analysis)/i,
        /bottleneck.*(?:analysis|identification)/i,
      ];

      // Performance metrics patterns
      const performancePatterns = [
        /time.*to.*hire/i,
        /cost.*per.*hire/i,
        /conversion.*rate/i,
        /quality.*(?:metrics|hire)/i,
        /performance.*(?:kpi|indicator)/i,
        /efficiency.*metrics/i,
      ];

      // Handle Analytics Requests
      for (const pattern of analyticsPatterns) {
        if (pattern.test(input)) {
          const analyticsTool = new RecruitmentAnalyticsTool(this.tenantId);
          toolsUsed.push('recruitment_analytics');

          // Extract time period if mentioned
          let timeframe = 'month';
          if (input.toLowerCase().includes('week')) timeframe = 'week';
          else if (input.toLowerCase().includes('quarter')) timeframe = 'quarter';
          else if (input.toLowerCase().includes('year')) timeframe = 'year';

          // Extract department if mentioned
          let department = null;
          const deptMatch = input.match(/(?:for|in)\s+([A-Za-z]+)\s+(?:department|dept)/i);
          if (deptMatch) {
            department = deptMatch[1];
          }

          const result = await analyticsTool._call({
            timeframe: timeframe as any,
            department,
            includeComparison: input.toLowerCase().includes('compare') || input.toLowerCase().includes('vs'),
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
          let responseMessage = `📊 **Recruitment Analytics Report** (${timeframe})${department ? ` - ${department} Department` : ''}\n\n`;

          // Overview metrics
          responseMessage += `**📈 Overview Metrics:**\n`;
          responseMessage += `- Total Applications: ${analytics.overview.totalApplications}\n`;
          responseMessage += `- Total Interviews: ${analytics.overview.totalInterviews}\n`;
          responseMessage += `- Total Hires: ${analytics.overview.totalHires}\n`;
          responseMessage += `- Overall Hire Rate: ${analytics.overview.hireRate}%\n\n`;

          // Department breakdown
          if (analytics.departmentBreakdown.length > 0) {
            responseMessage += `**🏢 Department Breakdown:**\n`;
            analytics.departmentBreakdown.forEach((dept: any) => {
              responseMessage += `- **${dept.department}**: ${dept.applications} applications, ${dept.hires} hires (${dept.hireRate}%)\n`;
            });
            responseMessage += `\n`;
          }

          // Hiring trends
          if (analytics.hiringTrends.length > 0) {
            responseMessage += `**📈 Hiring Trends:**\n`;
            analytics.hiringTrends.forEach((trend: any) => {
              responseMessage += `- ${trend.period}: ${trend.hires} hires (${trend.change > 0 ? '+' : ''}${trend.change}% vs previous)\n`;
            });
            responseMessage += `\n`;
          }

          // Time to hire analysis
          if (analytics.timeToHire) {
            responseMessage += `**⏱️ Time to Hire Analysis:**\n`;
            responseMessage += `- Average: ${analytics.timeToHire.average} days\n`;
            responseMessage += `- Median: ${analytics.timeToHire.median} days\n`;
            responseMessage += `- Fastest: ${analytics.timeToHire.fastest} days\n`;
            responseMessage += `- Slowest: ${analytics.timeToHire.slowest} days\n\n`;
          }

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Insights Generation
      for (const pattern of insightPatterns) {
        if (pattern.test(input)) {
          const insightsTool = new InsightGeneratorTool(this.tenantId);
          toolsUsed.push('insight_generator');

          // Extract focus area if mentioned
          let focusArea = 'overall';
          if (input.toLowerCase().includes('pipeline')) focusArea = 'pipeline';
          else if (input.toLowerCase().includes('source')) focusArea = 'sourcing';
          else if (input.toLowerCase().includes('performance')) focusArea = 'performance';
          else if (input.toLowerCase().includes('quality')) focusArea = 'quality';

          const result = await insightsTool._call({
            focusArea: focusArea as any,
            timeframe: 'month',
            includeRecommendations: true,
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

          const insights = data.insights;
          let responseMessage = `🔍 **AI-Generated Insights** - ${focusArea.toUpperCase()} Analysis\n\n`;

          // Key insights
          responseMessage += `**💡 Key Insights:**\n`;
          insights.keyInsights.forEach((insight: string, i: number) => {
            responseMessage += `${i + 1}. ${insight}\n`;
          });
          responseMessage += `\n`;

          // Recommendations
          if (insights.recommendations.length > 0) {
            responseMessage += `**🎯 Actionable Recommendations:**\n`;
            insights.recommendations.forEach((rec: any, i: number) => {
              responseMessage += `${i + 1}. **${rec.title}**\n`;
              responseMessage += `   - ${rec.description}\n`;
              responseMessage += `   - Priority: ${rec.priority}\n`;
              responseMessage += `   - Expected Impact: ${rec.impact}\n\n`;
            });
          }

          // Trends and patterns
          if (insights.patterns.length > 0) {
            responseMessage += `**📊 Identified Patterns:**\n`;
            insights.patterns.forEach((pattern: string, i: number) => {
              responseMessage += `${i + 1}. ${pattern}\n`;
            });
            responseMessage += `\n`;
          }

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Performance Metrics
      for (const pattern of performancePatterns) {
        if (pattern.test(input)) {
          const performanceTool = new PerformanceMetricsTool(this.tenantId, this.userId);
          toolsUsed.push('performance_metrics');

          // Extract specific metric if mentioned
          let metricType = 'all';
          if (input.toLowerCase().includes('time to hire')) metricType = 'time_to_hire';
          else if (input.toLowerCase().includes('cost per hire')) metricType = 'cost_per_hire';
          else if (input.toLowerCase().includes('conversion')) metricType = 'conversion_rates';
          else if (input.toLowerCase().includes('quality')) metricType = 'quality_metrics';

          const result = await performanceTool._call({
            metricType: metricType as any,
            timeframe: 'month',
            includeComparison: true,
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

          const metrics = data.metrics;
          let responseMessage = `📋 **Performance Metrics Report**${metricType !== 'all' ? ` - ${metricType.toUpperCase()}` : ''}\n\n`;

          // Efficiency metrics
          if (metrics.efficiency) {
            responseMessage += `**⚡ Efficiency Metrics:**\n`;
            responseMessage += `- Average Time to Hire: ${metrics.efficiency.avgTimeToHire} days\n`;
            responseMessage += `- Average Cost per Hire: $${metrics.efficiency.avgCostPerHire.toLocaleString()}\n`;
            responseMessage += `- Interviews per Hire: ${metrics.efficiency.interviewsPerHire}\n`;
            responseMessage += `- Process Efficiency Score: ${metrics.efficiency.processEfficiency}/100\n\n`;
          }

          // Quality metrics
          if (metrics.quality) {
            responseMessage += `**🎯 Quality Metrics:**\n`;
            responseMessage += `- Offer Acceptance Rate: ${metrics.quality.offerAcceptanceRate}%\n`;
            responseMessage += `- First Year Retention: ${metrics.quality.firstYearRetention}%\n`;
            responseMessage += `- Manager Satisfaction: ${metrics.quality.managerSatisfaction}/5.0\n`;
            responseMessage += `- Quality of Hire Score: ${metrics.quality.qualityScore}/100\n\n`;
          }

          // Conversion rates
          if (metrics.conversionRates) {
            responseMessage += `**📈 Conversion Rates:**\n`;
            Object.entries(metrics.conversionRates).forEach(([stage, rate]) => {
              responseMessage += `- ${stage.replace(/([A-Z])/g, ' $1').trim()}: ${rate}%\n`;
            });
            responseMessage += `\n`;
          }

          // Performance by department
          if (metrics.departmentPerformance && metrics.departmentPerformance.length > 0) {
            responseMessage += `**🏢 Department Performance:**\n`;
            metrics.departmentPerformance.forEach((dept: any) => {
              responseMessage += `- **${dept.department}**\n`;
              responseMessage += `  - Avg Time to Hire: ${dept.avgTimeToHire} days\n`;
              responseMessage += `  - Cost per Hire: $${dept.avgCostPerHire.toLocaleString()}\n`;
              responseMessage += `  - Quality Score: ${dept.qualityScore}/100\n\n`;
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
      console.error('Analytics insights agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred during analytics processing",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}
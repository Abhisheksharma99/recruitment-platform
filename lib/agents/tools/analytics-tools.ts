import { Tool } from "@langchain/core/tools";
import { z } from "zod";
import { executeQuery } from "@/lib/db";
import { GoogleGenerativeAI } from "@google/generative-ai";

export class RecruitmentAnalyticsTool extends Tool {
  name = "recruitment_analytics";
  description = `Generate comprehensive recruitment analytics including hiring trends, source effectiveness, time-to-hire metrics, and performance insights.`;
  
  schema = z.object({
    type: z.enum(['overview', 'hiring_trends', 'source_analysis', 'time_metrics', 'cost_analysis']).describe("Type of analytics to generate"),
    timeframe: z.string().optional().describe("Time period: 'week', 'month', 'quarter', 'year'"),
    department: z.string().optional().describe("Filter by specific department"),
    jobId: z.string().optional().describe("Filter by specific job"),
  });

  constructor(private tenantId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      let timeFilter = "";
      let timeLabel = "All Time";

      // Build time filter
      if (args.timeframe) {
        switch (args.timeframe.toLowerCase()) {
          case 'week':
            timeFilter = "AND created_at >= CURRENT_DATE - INTERVAL '7 days'";
            timeLabel = "Last 7 Days";
            break;
          case 'month':
            timeFilter = "AND created_at >= CURRENT_DATE - INTERVAL '1 month'";
            timeLabel = "Last Month";
            break;
          case 'quarter':
            timeFilter = "AND created_at >= CURRENT_DATE - INTERVAL '3 months'";
            timeLabel = "Last Quarter";
            break;
          case 'year':
            timeFilter = "AND created_at >= CURRENT_DATE - INTERVAL '1 year'";
            timeLabel = "Last Year";
            break;
        }
      }

      switch (args.type) {
        case 'overview':
          // Comprehensive recruitment overview
          const overviewQuery = `
            SELECT 
              COUNT(DISTINCT c.id) as total_candidates,
              COUNT(DISTINCT j.id) as total_jobs,
              COUNT(DISTINCT a.id) as total_applications,
              COUNT(DISTINCT CASE WHEN a.status = 'hired' THEN a.id END) as hired_count,
              COUNT(DISTINCT CASE WHEN a.status = 'rejected' THEN a.id END) as rejected_count,
              COUNT(DISTINCT CASE WHEN a.status IN ('applied', 'screening', 'technical', 'final', 'offer') THEN a.id END) as active_applications,
              AVG(CASE WHEN a.status = 'hired' THEN EXTRACT(EPOCH FROM (a.updated_at - a.applied_at))/86400 END) as avg_time_to_hire,
              COUNT(DISTINCT d.name) as active_departments
            FROM candidates c
            LEFT JOIN applications a ON c.id = a.candidate_id
            LEFT JOIN jobs j ON a.job_id = j.id
            LEFT JOIN departments d ON j.department = d.name
            WHERE c.tenant_id = $1 ${timeFilter}
          `;

          const overviewResult = await executeQuery(overviewQuery, [this.tenantId]);
          const overview = overviewResult.rows[0];

          // Department breakdown
          const deptQuery = `
            SELECT 
              j.department,
              COUNT(DISTINCT a.id) as applications,
              COUNT(DISTINCT CASE WHEN a.status = 'hired' THEN a.id END) as hires,
              ROUND(COUNT(DISTINCT CASE WHEN a.status = 'hired' THEN a.id END) * 100.0 / NULLIF(COUNT(DISTINCT a.id), 0), 2) as hire_rate
            FROM jobs j
            LEFT JOIN applications a ON j.id = a.job_id
            WHERE j.tenant_id = $1 ${timeFilter.replace('created_at', 'j.created_at')}
            GROUP BY j.department
            ORDER BY applications DESC
          `;

          const deptResult = await executeQuery(deptQuery, [this.tenantId]);

          return JSON.stringify({
            success: true,
            analytics: {
              timeframe: timeLabel,
              summary: {
                totalCandidates: parseInt(overview.total_candidates) || 0,
                totalJobs: parseInt(overview.total_jobs) || 0,
                totalApplications: parseInt(overview.total_applications) || 0,
                hiredCount: parseInt(overview.hired_count) || 0,
                rejectedCount: parseInt(overview.rejected_count) || 0,
                activeApplications: parseInt(overview.active_applications) || 0,
                averageTimeToHire: overview.avg_time_to_hire ? Math.round(parseFloat(overview.avg_time_to_hire)) : 0,
                activeDepartments: parseInt(overview.active_departments) || 0,
                overallHireRate: overview.total_applications > 0 ? 
                  Math.round((parseInt(overview.hired_count) / parseInt(overview.total_applications)) * 100) : 0
              },
              departmentBreakdown: deptResult.rows
            }
          });

        case 'hiring_trends':
          // Monthly hiring trends
          const trendsQuery = `
            SELECT 
              DATE_TRUNC('month', a.updated_at) as month,
              COUNT(DISTINCT CASE WHEN a.status = 'hired' THEN a.id END) as hires,
              COUNT(DISTINCT a.id) as total_applications,
              AVG(CASE WHEN a.status = 'hired' THEN EXTRACT(EPOCH FROM (a.updated_at - a.applied_at))/86400 END) as avg_time_to_hire
            FROM applications a
            JOIN candidates c ON a.candidate_id = c.id
            WHERE c.tenant_id = $1 ${timeFilter.replace('created_at', 'a.applied_at')}
            GROUP BY DATE_TRUNC('month', a.updated_at)
            ORDER BY month DESC
            LIMIT 12
          `;

          const trendsResult = await executeQuery(trendsQuery, [this.tenantId]);

          return JSON.stringify({
            success: true,
            analytics: {
              timeframe: timeLabel,
              monthlyTrends: trendsResult.rows.map(row => ({
                month: row.month,
                hires: parseInt(row.hires) || 0,
                applications: parseInt(row.total_applications) || 0,
                avgTimeToHire: row.avg_time_to_hire ? Math.round(parseFloat(row.avg_time_to_hire)) : 0,
                hireRate: row.total_applications > 0 ? 
                  Math.round((parseInt(row.hires) / parseInt(row.total_applications)) * 100) : 0
              }))
            }
          });

        case 'time_metrics':
          // Time-to-hire analysis by stage
          const timeQuery = `
            SELECT 
              j.department,
              j.title,
              AVG(CASE WHEN a.status = 'hired' THEN EXTRACT(EPOCH FROM (a.updated_at - a.applied_at))/86400 END) as avg_time_to_hire,
              COUNT(CASE WHEN a.status = 'hired' THEN 1 END) as hired_count,
              MIN(CASE WHEN a.status = 'hired' THEN EXTRACT(EPOCH FROM (a.updated_at - a.applied_at))/86400 END) as min_time_to_hire,
              MAX(CASE WHEN a.status = 'hired' THEN EXTRACT(EPOCH FROM (a.updated_at - a.applied_at))/86400 END) as max_time_to_hire
            FROM jobs j
            LEFT JOIN applications a ON j.id = a.job_id
            WHERE j.tenant_id = $1 ${timeFilter.replace('created_at', 'j.created_at')}
            GROUP BY j.id, j.department, j.title
            HAVING COUNT(CASE WHEN a.status = 'hired' THEN 1 END) > 0
            ORDER BY avg_time_to_hire ASC
          `;

          const timeResult = await executeQuery(timeQuery, [this.tenantId]);

          return JSON.stringify({
            success: true,
            analytics: {
              timeframe: timeLabel,
              timeToHireMetrics: timeResult.rows.map(row => ({
                department: row.department,
                jobTitle: row.title,
                avgTimeToHire: Math.round(parseFloat(row.avg_time_to_hire)),
                minTimeToHire: Math.round(parseFloat(row.min_time_to_hire)),
                maxTimeToHire: Math.round(parseFloat(row.max_time_to_hire)),
                hiredCount: parseInt(row.hired_count)
              }))
            }
          });

        default:
          return JSON.stringify({
            success: false,
            error: "Invalid analytics type specified"
          });
      }

    } catch (error) {
      console.error("Error generating recruitment analytics:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to generate analytics",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class InsightGeneratorTool extends Tool {
  name = "generate_insights";
  description = `Use AI to generate intelligent insights and recommendations based on recruitment data patterns and trends.`;
  
  schema = z.object({
    dataType: z.enum(['pipeline', 'performance', 'trends', 'optimization']).describe("Type of data to analyze"),
    context: z.string().describe("Specific context or data to analyze"),
    focusArea: z.string().optional().describe("Specific area to focus insights on"),
  });

  private genAI: GoogleGenerativeAI;

  constructor(private tenantId: string) {
    super();
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      const prompt = `
You are an AI recruitment analyst. Analyze the following recruitment data and provide actionable insights and recommendations.

Data Type: ${args.dataType}
Context: ${args.context}
Focus Area: ${args.focusArea || 'General optimization'}

Please provide insights in the following JSON format:
{
  "insights": [
    {
      "category": "Category name (e.g., 'Pipeline Efficiency', 'Hiring Speed')",
      "observation": "What the data shows",
      "implication": "What this means for the business",
      "recommendation": "Specific actionable recommendation",
      "priority": "high|medium|low",
      "expectedImpact": "Brief description of expected impact"
    }
  ],
  "keyMetrics": [
    {
      "metric": "Metric name",
      "value": "Current value",
      "benchmark": "Industry benchmark or target",
      "status": "above|below|at target"
    }
  ],
  "nextSteps": [
    "Specific action item 1",
    "Specific action item 2",
    "Specific action item 3"
  ],
  "summary": "Overall assessment and key takeaway"
}

Focus on practical, implementable recommendations that can improve recruitment outcomes.
`;

      let text = ''
      let modelUsed = 'unknown'

      // TIER 1: Try Groq (Free/cheap, fast) - llama-3.3-70b-versatile for analytics insights
      if (process.env.GROQ_API_KEY) {
        try {
          console.log('🚀 TIER 1: Trying Groq (llama-3.3-70b-versatile) for recruitment insights...')
          const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model: 'llama-3.3-70b-versatile',
              messages: [
                {
                  role: 'system',
                  content: 'You are an expert AI recruitment analyst. Return only valid JSON, no markdown, no explanations.'
                },
                {
                  role: 'user',
                  content: prompt
                }
              ],
              temperature: 0.7,
              max_tokens: 1024
            })
          })

          if (response.ok) {
            const data = await response.json()
            text = data.choices?.[0]?.message?.content || ''
            modelUsed = 'groq/llama-3.3-70b-versatile'
            console.log('✅ Groq succeeded for recruitment insights')
          } else {
            throw new Error(`Groq API error: ${response.statusText}`)
          }
        } catch (groqError) {
          console.warn('⚠️  Groq TIER 1 failed, falling back to Gemini:', groqError)
        }
      }

      // TIER 2: Fallback to Gemini if Groq failed
      if (!text) {
        try {
          console.log('🚀 TIER 2: Trying Gemini (gemini-2.5-flash) as fallback...')
          const model = this.genAI.getGenerativeModel({
            model: "gemini-2.5-flash",
            generationConfig: {
              temperature: 0.7,
              topP: 0.95,
              topK: 20,
              maxOutputTokens: 1024,
            }
          })

          const result = await model.generateContent(prompt)
          const response = await result.response
          text = response.text()
          modelUsed = 'gemini/gemini-2.5-flash'
          console.log('✅ Gemini succeeded for recruitment insights')
        } catch (geminiError) {
          console.error('❌ Gemini TIER 2 also failed:', geminiError)
          throw new Error('All AI providers failed for recruitment insights')
        }
      }

      // Parse AI response
      let jsonText = text.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      const insights = JSON.parse(jsonText);

      return JSON.stringify({
        success: true,
        aiInsights: insights,
        modelUsed
      }, null, 2);

    } catch (error) {
      console.error("Error generating AI insights:", error);
      
      if (error instanceof SyntaxError) {
        return JSON.stringify({
          success: false,
          error: "Failed to parse AI insights. Please try again.",
        });
      }
      
      return JSON.stringify({
        success: false,
        error: "Failed to generate insights",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class PerformanceMetricsTool extends Tool {
  name = "performance_metrics";
  description = `Calculate and analyze key recruitment performance metrics including efficiency ratios, quality scores, and ROI indicators.`;
  
  schema = z.object({
    metricType: z.enum(['efficiency', 'quality', 'cost', 'satisfaction']).describe("Type of performance metrics to calculate"),
    timeframe: z.string().optional().describe("Time period for analysis"),
    compareToBaseline: z.boolean().optional().describe("Compare to historical baseline"),
  });

  constructor(private tenantId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      let timeFilter = "";
      let timeLabel = "All Time";

      if (args.timeframe) {
        switch (args.timeframe.toLowerCase()) {
          case 'week':
            timeFilter = "AND created_at >= CURRENT_DATE - INTERVAL '7 days'";
            timeLabel = "Last 7 Days";
            break;
          case 'month':
            timeFilter = "AND created_at >= CURRENT_DATE - INTERVAL '1 month'";
            timeLabel = "Last Month";
            break;
          case 'quarter':
            timeFilter = "AND created_at >= CURRENT_DATE - INTERVAL '3 months'";
            timeLabel = "Last Quarter";
            break;
        }
      }

      switch (args.metricType) {
        case 'efficiency':
          // Recruitment efficiency metrics
          const efficiencyQuery = `
            SELECT 
              COUNT(DISTINCT j.id) as total_jobs,
              COUNT(DISTINCT a.id) as total_applications,
              COUNT(DISTINCT CASE WHEN a.status = 'hired' THEN a.id END) as total_hires,
              AVG(CASE WHEN a.status = 'hired' THEN EXTRACT(EPOCH FROM (a.updated_at - a.applied_at))/86400 END) as avg_time_to_hire,
              COUNT(DISTINCT a.id) / NULLIF(COUNT(DISTINCT j.id), 0) as applications_per_job,
              COUNT(DISTINCT CASE WHEN a.status = 'hired' THEN a.id END) / NULLIF(COUNT(DISTINCT j.id), 0) as hires_per_job,
              COUNT(DISTINCT CASE WHEN a.status = 'hired' THEN a.id END) * 100.0 / NULLIF(COUNT(DISTINCT a.id), 0) as overall_conversion_rate
            FROM jobs j
            LEFT JOIN applications a ON j.id = a.job_id
            WHERE j.tenant_id = $1 ${timeFilter.replace('created_at', 'j.created_at')}
          `;

          const efficiencyResult = await executeQuery(efficiencyQuery, [this.tenantId]);
          const efficiency = efficiencyResult.rows[0];

          // Stage-wise efficiency
          const stageEfficiencyQuery = `
            SELECT 
              COUNT(CASE WHEN a.status IN ('applied', 'screening', 'technical', 'final', 'offer', 'hired') THEN 1 END) as applied_count,
              COUNT(CASE WHEN a.status IN ('screening', 'technical', 'final', 'offer', 'hired') THEN 1 END) as screening_count,
              COUNT(CASE WHEN a.status IN ('technical', 'final', 'offer', 'hired') THEN 1 END) as technical_count,
              COUNT(CASE WHEN a.status IN ('final', 'offer', 'hired') THEN 1 END) as final_count,
              COUNT(CASE WHEN a.status IN ('offer', 'hired') THEN 1 END) as offer_count,
              COUNT(CASE WHEN a.status = 'hired' THEN 1 END) as hired_count
            FROM applications a
            JOIN candidates c ON a.candidate_id = c.id
            WHERE c.tenant_id = $1 ${timeFilter.replace('created_at', 'a.applied_at')}
          `;

          const stageResult = await executeQuery(stageEfficiencyQuery, [this.tenantId]);
          const stages = stageResult.rows[0];

          return JSON.stringify({
            success: true,
            metrics: {
              timeframe: timeLabel,
              efficiencyMetrics: {
                totalJobs: parseInt(efficiency.total_jobs) || 0,
                totalApplications: parseInt(efficiency.total_applications) || 0,
                totalHires: parseInt(efficiency.total_hires) || 0,
                avgTimeToHire: efficiency.avg_time_to_hire ? Math.round(parseFloat(efficiency.avg_time_to_hire)) : 0,
                applicationsPerJob: efficiency.applications_per_job ? Math.round(parseFloat(efficiency.applications_per_job) * 10) / 10 : 0,
                hiresPerJob: efficiency.hires_per_job ? Math.round(parseFloat(efficiency.hires_per_job) * 10) / 10 : 0,
                overallConversionRate: efficiency.overall_conversion_rate ? Math.round(parseFloat(efficiency.overall_conversion_rate) * 10) / 10 : 0
              },
              stageConversionRates: {
                appliedToScreening: stages.applied_count > 0 ? Math.round((parseInt(stages.screening_count) / parseInt(stages.applied_count)) * 100) : 0,
                screeningToTechnical: stages.screening_count > 0 ? Math.round((parseInt(stages.technical_count) / parseInt(stages.screening_count)) * 100) : 0,
                technicalToFinal: stages.technical_count > 0 ? Math.round((parseInt(stages.final_count) / parseInt(stages.technical_count)) * 100) : 0,
                finalToOffer: stages.final_count > 0 ? Math.round((parseInt(stages.offer_count) / parseInt(stages.final_count)) * 100) : 0,
                offerToHired: stages.offer_count > 0 ? Math.round((parseInt(stages.hired_count) / parseInt(stages.offer_count)) * 100) : 0
              }
            }
          });

        case 'quality':
          // Quality metrics - hiring success indicators
          const qualityQuery = `
            SELECT 
              j.department,
              COUNT(CASE WHEN a.status = 'hired' THEN 1 END) as hires,
              AVG(CASE WHEN a.status = 'hired' THEN EXTRACT(EPOCH FROM (a.updated_at - a.applied_at))/86400 END) as avg_time_to_hire,
              COUNT(CASE WHEN a.status = 'rejected' THEN 1 END) as rejections,
              COUNT(a.id) as total_applications
            FROM jobs j
            LEFT JOIN applications a ON j.id = a.job_id
            WHERE j.tenant_id = $1 ${timeFilter.replace('created_at', 'j.created_at')}
            GROUP BY j.department
            ORDER BY hires DESC
          `;

          const qualityResult = await executeQuery(qualityQuery, [this.tenantId]);

          return JSON.stringify({
            success: true,
            metrics: {
              timeframe: timeLabel,
              qualityMetrics: qualityResult.rows.map(row => ({
                department: row.department,
                hires: parseInt(row.hires) || 0,
                avgTimeToHire: row.avg_time_to_hire ? Math.round(parseFloat(row.avg_time_to_hire)) : 0,
                rejections: parseInt(row.rejections) || 0,
                totalApplications: parseInt(row.total_applications) || 0,
                selectivityRate: row.total_applications > 0 ? 
                  Math.round((parseInt(row.hires) / parseInt(row.total_applications)) * 100) : 0
              }))
            }
          });

        default:
          return JSON.stringify({
            success: false,
            error: "Invalid metric type specified"
          });
      }

    } catch (error) {
      console.error("Error calculating performance metrics:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to calculate performance metrics",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}
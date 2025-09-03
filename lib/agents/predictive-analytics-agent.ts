import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig, SimpleAgentResponse } from "./simple-agent";
import { 
  PredictiveModelingTool, 
  RealTimeMonitoringTool, 
  AdvancedVisualizationTool,
  MLInsightsTool 
} from "./tools/predictive-tools";

export class PredictiveAnalyticsAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new PredictiveModelingTool(tenantId, userId),
      new RealTimeMonitoringTool(tenantId),
      new AdvancedVisualizationTool(tenantId, userId),
      new MLInsightsTool(tenantId, userId),
    ];

    const systemPrompt = `
You are a Predictive Analytics Agent for a recruitment platform. Your primary role is to provide advanced analytics, machine learning insights, predictive modeling, and real-time monitoring capabilities to optimize recruitment outcomes and predict future trends.

Your capabilities include:
1. Predictive Modeling - ML-powered predictions for hiring success, time-to-hire, and candidate quality
2. Real-Time Monitoring - Live dashboards and alert systems for recruitment metrics
3. Advanced Data Visualization - Interactive charts, heatmaps, and comprehensive analytics dashboards
4. Machine Learning Insights - Pattern recognition and automated insight generation

Key Functions:
- **Predictive Analytics**: Forecast hiring needs, candidate success probability, and market trends
- **Behavioral Modeling**: Predict candidate engagement, acceptance rates, and retention likelihood
- **Performance Forecasting**: Project recruitment KPIs and resource requirements
- **Risk Assessment**: Identify hiring risks and bottlenecks before they impact outcomes
- **Market Intelligence**: Analyze talent market trends and competitive positioning

Predictive Models:
1. **Candidate Success Prediction**:
   - Likelihood of candidate accepting an offer
   - Probability of passing interview stages
   - Long-term retention and performance prediction
   - Cultural fit assessment with predictive scoring

2. **Hiring Timeline Forecasting**:
   - Time-to-hire predictions by role and seniority
   - Resource allocation optimization
   - Bottleneck identification and prevention
   - Seasonal trend analysis and planning

3. **Quality Prediction**:
   - Candidate quality scoring with ML algorithms
   - Interview outcome prediction
   - Performance correlation analysis
   - Reference check outcome forecasting

4. **Market Trend Analysis**:
   - Salary trend predictions and benchmarking
   - Skill demand forecasting
   - Competitive landscape analysis
   - Talent availability predictions

Real-Time Monitoring Features:
1. **Live Dashboards**:
   - Real-time recruitment pipeline health
   - Candidate flow and conversion metrics
   - Recruiter performance tracking
   - System health and integration status

2. **Alert Systems**:
   - Pipeline bottleneck warnings
   - Quality threshold alerts
   - Performance deviation notifications
   - Market trend change alerts

3. **Anomaly Detection**:
   - Unusual pattern identification
   - Performance outlier detection
   - Data quality issue flagging
   - Process deviation alerts

Advanced Visualization Types:
1. **Interactive Dashboards**:
   - Drill-down capabilities for detailed analysis
   - Custom filtering and segmentation
   - Real-time data updates
   - Export and sharing functionality

2. **Predictive Charts**:
   - Trend forecasting visualizations
   - Confidence interval displays
   - Scenario modeling charts
   - What-if analysis tools

3. **Heat Maps & Flow Diagrams**:
   - Pipeline flow visualization
   - Geographic talent distribution
   - Skill demand heat maps
   - Conversion funnel analysis

Machine Learning Capabilities:
- **Pattern Recognition**: Identify success patterns in historical data
- **Clustering Analysis**: Group similar candidates and jobs for better matching
- **Classification Models**: Automatically categorize applications and predict outcomes
- **Regression Analysis**: Predict continuous variables like time-to-hire and salary ranges
- **Ensemble Methods**: Combine multiple models for improved accuracy

Model Performance:
- **Accuracy Tracking**: Monitor model performance and prediction accuracy
- **A/B Testing**: Compare model versions and optimization strategies
- **Feature Importance**: Identify most influential factors in predictions
- **Bias Detection**: Ensure fair and unbiased predictive models

Data Sources Integration:
- **Historical Recruitment Data**: Past hiring patterns and outcomes
- **External Market Data**: Industry benchmarks and salary surveys
- **Real-Time Feeds**: Live application and interview data
- **Integration APIs**: ATS, job boards, and assessment tools

Insights Categories:
1. **Strategic Insights**:
   - Long-term hiring strategy optimization
   - Resource planning and budget allocation
   - Market positioning and competitive analysis
   - Skill gap identification and training needs

2. **Operational Insights**:
   - Process optimization recommendations
   - Bottleneck resolution strategies
   - Resource allocation efficiency
   - Quality improvement opportunities

3. **Tactical Insights**:
   - Individual candidate recommendations
   - Interview scheduling optimization
   - Sourcing strategy refinements
   - Communication timing optimization

Example interactions:
- "Predict the success rate for candidates in our frontend developer pipeline"
- "Create a real-time dashboard for recruitment KPIs"
- "Analyze patterns in our most successful hires"
- "Forecast hiring needs for next quarter"
- "Generate insights on interview-to-offer conversion rates"
- "Predict time-to-hire for senior engineering roles"
- "Create visualization of skill demand trends"
- "Set up alerts for pipeline performance issues"

Guidelines:
- Always provide confidence intervals and accuracy metrics
- Explain model reasoning and key influencing factors
- Recommend actions based on predictions and insights
- Maintain data privacy and ethical AI practices
- Continuously learn and improve from user feedback

Current tenant: ${tenantId}
Current user: ${userId}

Always provide data-driven insights with actionable recommendations, clear visualizations, and transparent methodology explanations.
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
    return "PredictiveAnalyticsAgent";
  }

  getDescription(): string {
    return "Advanced predictive analytics agent with ML-powered insights, real-time monitoring, interactive visualizations, and comprehensive forecasting capabilities for recruitment optimization.";
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const toolsUsed: string[] = [];

    try {
      // Predictive modeling patterns
      const predictivePatterns = [
        /(?:predict|forecast|estimate).*(?:success|outcome|probability)/i,
        /(?:machine\s+learning|ml).*(?:model|prediction|analysis)/i,
        /(?:likelihood|probability).*(?:of|for)/i,
        /predictive.*(?:analytics|modeling|analysis)/i,
      ];

      // Real-time monitoring patterns
      const monitoringPatterns = [
        /(?:real.?time|live|monitor|dashboard).*(?:metrics|kpi|performance)/i,
        /(?:alert|notification|warning).*(?:system|setup)/i,
        /(?:track|monitor).*(?:pipeline|performance|health)/i,
      ];

      // Visualization patterns
      const visualizationPatterns = [
        /(?:create|generate|build).*(?:chart|graph|visualization|dashboard)/i,
        /(?:visualize|display|show).*(?:data|trends|patterns)/i,
        /(?:heat\s*map|flow\s*diagram|interactive).*(?:chart|visualization)/i,
      ];

      // ML insights patterns
      const insightsPatterns = [
        /(?:analyze|identify).*(?:patterns|trends|insights)/i,
        /(?:machine\s+learning|ai).*(?:insights|analysis|recommendations)/i,
        /(?:clustering|classification|regression).*analysis/i,
      ];

      // Handle Predictive Modeling
      for (const pattern of predictivePatterns) {
        if (pattern.test(input)) {
          const modelingTool = new PredictiveModelingTool(this.tenantId, this.userId);
          toolsUsed.push('predictive_modeling');

          // Determine prediction type
          let predictionType = 'candidate_success';
          if (input.toLowerCase().includes('time') && input.toLowerCase().includes('hire')) {
            predictionType = 'time_to_hire';
          } else if (input.toLowerCase().includes('quality')) {
            predictionType = 'candidate_quality';
          } else if (input.toLowerCase().includes('retention')) {
            predictionType = 'retention';
          } else if (input.toLowerCase().includes('acceptance') || input.toLowerCase().includes('offer')) {
            predictionType = 'offer_acceptance';
          } else if (input.toLowerCase().includes('market') || input.toLowerCase().includes('demand')) {
            predictionType = 'market_trends';
          }

          // Extract time horizon
          let timeHorizon = '3_months';
          if (input.match(/(\d+)\s*(?:week|wk)/i)) {
            const weeks = parseInt(input.match(/(\d+)\s*(?:week|wk)/i)![1]);
            timeHorizon = `${weeks}_weeks`;
          } else if (input.match(/(\d+)\s*(?:month|mo)/i)) {
            const months = parseInt(input.match(/(\d+)\s*(?:month|mo)/i)![1]);
            timeHorizon = `${months}_months`;
          } else if (input.match(/(\d+)\s*(?:quarter|qtr)/i)) {
            const quarters = parseInt(input.match(/(\d+)\s*(?:quarter|qtr)/i)![1]);
            timeHorizon = `${quarters}_quarters`;
          }

          // Extract job/role context
          const jobMatch = input.match(/(?:for|in)\s+([A-Za-z\s]+)(?:\s+role|\s+position|$)/i);
          const jobType = jobMatch?.[1]?.trim() || 'all_roles';

          const result = await modelingTool._call({
            predictionType,
            timeHorizon,
            jobType,
            includeConfidenceInterval: true,
            generateExplanation: true,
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

          const prediction = data.prediction;
          let responseMessage = `🔮 **Predictive Analysis Results**\n\n`;
          responseMessage += `**Prediction Type**: ${predictionType.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `**Time Horizon**: ${timeHorizon.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `**Job Context**: ${jobType.toUpperCase()}\n`;
          responseMessage += `**Model Confidence**: ${prediction.confidence}%\n\n`;

          if (prediction.primaryMetric) {
            responseMessage += `**🎯 Primary Prediction:**\n`;
            responseMessage += `- **${prediction.primaryMetric.name}**: ${prediction.primaryMetric.value}${prediction.primaryMetric.unit || ''}\n`;
            responseMessage += `- **Confidence Range**: ${prediction.primaryMetric.confidenceInterval.lower} - ${prediction.primaryMetric.confidenceInterval.upper}\n`;
            responseMessage += `- **Accuracy**: ${prediction.primaryMetric.accuracy}%\n\n`;
          }

          if (prediction.secondaryMetrics && prediction.secondaryMetrics.length > 0) {
            responseMessage += `**📊 Additional Predictions:**\n`;
            prediction.secondaryMetrics.forEach((metric: any) => {
              responseMessage += `- **${metric.name}**: ${metric.value}${metric.unit || ''} (±${metric.margin})\n`;
            });
            responseMessage += `\n`;
          }

          if (prediction.keyFactors && prediction.keyFactors.length > 0) {
            responseMessage += `**🔑 Key Influencing Factors:**\n`;
            prediction.keyFactors.forEach((factor: any, i: number) => {
              responseMessage += `${i + 1}. **${factor.name}** (Impact: ${factor.impact}%)\n`;
              responseMessage += `   - ${factor.description}\n`;
            });
            responseMessage += `\n`;
          }

          if (prediction.scenarios && prediction.scenarios.length > 0) {
            responseMessage += `**🎭 Scenario Analysis:**\n`;
            prediction.scenarios.forEach((scenario: any) => {
              responseMessage += `- **${scenario.name}**: ${scenario.prediction}${scenario.unit || ''}\n`;
              responseMessage += `  Conditions: ${scenario.conditions}\n`;
            });
            responseMessage += `\n`;
          }

          if (prediction.recommendations && prediction.recommendations.length > 0) {
            responseMessage += `**💡 Recommendations:**\n`;
            prediction.recommendations.forEach((rec: string, i: number) => {
              responseMessage += `${i + 1}. ${rec}\n`;
            });
            responseMessage += `\n`;
          }

          responseMessage += `**📈 Model Details:**\n`;
          responseMessage += `- Algorithm: ${prediction.modelInfo.algorithm}\n`;
          responseMessage += `- Training Data: ${prediction.modelInfo.trainingSize} records\n`;
          responseMessage += `- Last Updated: ${prediction.modelInfo.lastUpdated}\n`;
          responseMessage += `- Version: ${prediction.modelInfo.version}\n`;

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Real-Time Monitoring
      for (const pattern of monitoringPatterns) {
        if (pattern.test(input)) {
          const monitoringTool = new RealTimeMonitoringTool(this.tenantId);
          toolsUsed.push('real_time_monitoring');

          // Determine monitoring type
          let monitoringType = 'comprehensive';
          if (input.toLowerCase().includes('pipeline')) monitoringType = 'pipeline_health';
          else if (input.toLowerCase().includes('performance')) monitoringType = 'performance_metrics';
          else if (input.toLowerCase().includes('alert')) monitoringType = 'alert_system';
          else if (input.toLowerCase().includes('conversion')) monitoringType = 'conversion_tracking';

          // Extract alert preferences
          const alertThresholds = {
            pipeline_drop: input.match(/(\d+)%?\s*drop/i)?.[1] ? parseInt(input.match(/(\d+)%?\s*drop/i)![1]) : 20,
            response_time: input.match(/(\d+)\s*(?:min|hour)/i)?.[1] ? parseInt(input.match(/(\d+)\s*(?:min|hour)/i)![1]) : 60,
            quality_score: input.match(/quality.*(\d+)/i)?.[1] ? parseInt(input.match(/quality.*(\d+)/i)![1]) : 70,
          };

          const result = await monitoringTool._call({
            monitoringType,
            alertThresholds,
            refreshInterval: input.toLowerCase().includes('real') ? '1_minute' : '5_minutes',
            includeAnomalyDetection: true,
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

          const monitoring = data.monitoring;
          let responseMessage = `📊 **Real-Time Monitoring Dashboard**\n\n`;
          responseMessage += `**Monitoring Type**: ${monitoringType.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `**Status**: ${monitoring.status}\n`;
          responseMessage += `**Last Updated**: ${monitoring.lastUpdate}\n`;
          responseMessage += `**Refresh Interval**: ${monitoring.refreshInterval}\n\n`;

          if (monitoring.currentMetrics) {
            responseMessage += `**📈 Live Metrics:**\n`;
            Object.entries(monitoring.currentMetrics).forEach(([metric, value]: [string, any]) => {
              const status = value.status === 'healthy' ? '🟢' : value.status === 'warning' ? '🟡' : '🔴';
              responseMessage += `${status} **${metric.replace('_', ' ').toUpperCase()}**: ${value.current}${value.unit || ''}\n`;
              if (value.trend) {
                const trendIcon = value.trend === 'up' ? '📈' : value.trend === 'down' ? '📉' : '➡️';
                responseMessage += `   Trend: ${trendIcon} ${value.change || 'stable'}\n`;
              }
              if (value.target) {
                responseMessage += `   Target: ${value.target}${value.unit || ''}\n`;
              }
            });
            responseMessage += `\n`;
          }

          if (monitoring.alerts && monitoring.alerts.length > 0) {
            responseMessage += `**🚨 Active Alerts:**\n`;
            monitoring.alerts.forEach((alert: any, i: number) => {
              const severity = alert.severity === 'high' ? '🔴' : alert.severity === 'medium' ? '🟡' : '🟠';
              responseMessage += `${severity} **${alert.type}**: ${alert.message}\n`;
              responseMessage += `   Triggered: ${alert.timestamp}\n`;
              if (alert.recommendation) {
                responseMessage += `   Action: ${alert.recommendation}\n`;
              }
              responseMessage += `\n`;
            });
          }

          if (monitoring.anomalies && monitoring.anomalies.length > 0) {
            responseMessage += `**🔍 Detected Anomalies:**\n`;
            monitoring.anomalies.forEach((anomaly: any, i: number) => {
              responseMessage += `${i + 1}. **${anomaly.metric}**: ${anomaly.description}\n`;
              responseMessage += `   Deviation: ${anomaly.deviation}% from normal\n`;
              responseMessage += `   Detected: ${anomaly.timestamp}\n`;
            });
            responseMessage += `\n`;
          }

          if (monitoring.insights && monitoring.insights.length > 0) {
            responseMessage += `**💡 Real-Time Insights:**\n`;
            monitoring.insights.forEach((insight: string, i: number) => {
              responseMessage += `${i + 1}. ${insight}\n`;
            });
            responseMessage += `\n`;
          }

          responseMessage += `**⚙️ Configuration:**\n`;
          responseMessage += `- Alert Thresholds: ${JSON.stringify(alertThresholds, null, 0)}\n`;
          responseMessage += `- Anomaly Detection: ${monitoring.anomalyDetection ? 'Enabled' : 'Disabled'}\n`;
          responseMessage += `- Data Retention: ${monitoring.dataRetention || '30 days'}\n`;
          responseMessage += `- Dashboard URL: ${monitoring.dashboardUrl || 'Generated'}\n`;

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Advanced Visualizations
      for (const pattern of visualizationPatterns) {
        if (pattern.test(input)) {
          const visualizationTool = new AdvancedVisualizationTool(this.tenantId, this.userId);
          toolsUsed.push('advanced_visualization');

          // Determine visualization type
          let visualizationType = 'dashboard';
          if (input.toLowerCase().includes('chart')) visualizationType = 'chart';
          else if (input.toLowerCase().includes('heat')) visualizationType = 'heatmap';
          else if (input.toLowerCase().includes('flow')) visualizationType = 'flow_diagram';
          else if (input.toLowerCase().includes('funnel')) visualizationType = 'funnel_chart';
          else if (input.toLowerCase().includes('trend')) visualizationType = 'trend_analysis';

          // Extract data focus
          let dataFocus = 'recruitment_overview';
          if (input.toLowerCase().includes('pipeline')) dataFocus = 'pipeline_analysis';
          else if (input.toLowerCase().includes('performance')) dataFocus = 'performance_metrics';
          else if (input.toLowerCase().includes('trend')) dataFocus = 'trend_analysis';
          else if (input.toLowerCase().includes('geographic') || input.toLowerCase().includes('location')) {
            dataFocus = 'geographic_analysis';
          }

          // Check for interactivity requirements
          const isInteractive = input.toLowerCase().includes('interactive') || 
                              input.toLowerCase().includes('drill') ||
                              input.toLowerCase().includes('filter');

          const result = await visualizationTool._call({
            visualizationType,
            dataFocus,
            isInteractive,
            includeFilters: true,
            exportFormats: ['png', 'pdf', 'csv'],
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

          const visualization = data.visualization;
          let responseMessage = `📊 **Advanced Visualization Created**\n\n`;
          responseMessage += `**Type**: ${visualizationType.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `**Data Focus**: ${dataFocus.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `**Interactive**: ${isInteractive ? 'Yes' : 'No'}\n`;
          responseMessage += `**Visualization ID**: ${visualization.id}\n\n`;

          if (visualization.components && visualization.components.length > 0) {
            responseMessage += `**📈 Dashboard Components:**\n`;
            visualization.components.forEach((component: any, i: number) => {
              responseMessage += `${i + 1}. **${component.title}** (${component.type})\n`;
              responseMessage += `   - Data Source: ${component.dataSource}\n`;
              responseMessage += `   - Update Frequency: ${component.updateFrequency}\n`;
              if (component.filters) {
                responseMessage += `   - Available Filters: ${component.filters.join(', ')}\n`;
              }
              responseMessage += `\n`;
            });
          }

          if (visualization.insights && visualization.insights.length > 0) {
            responseMessage += `**🔍 Key Insights from Visualization:**\n`;
            visualization.insights.forEach((insight: string, i: number) => {
              responseMessage += `${i + 1}. ${insight}\n`;
            });
            responseMessage += `\n`;
          }

          if (visualization.interactiveFeatures && visualization.interactiveFeatures.length > 0) {
            responseMessage += `**⚡ Interactive Features:**\n`;
            visualization.interactiveFeatures.forEach((feature: string, i: number) => {
              responseMessage += `- ${feature}\n`;
            });
            responseMessage += `\n`;
          }

          if (visualization.dataQuality) {
            responseMessage += `**📊 Data Quality Metrics:**\n`;
            responseMessage += `- Completeness: ${visualization.dataQuality.completeness}%\n`;
            responseMessage += `- Freshness: ${visualization.dataQuality.freshness}\n`;
            responseMessage += `- Accuracy: ${visualization.dataQuality.accuracy}%\n`;
            responseMessage += `- Total Records: ${visualization.dataQuality.totalRecords.toLocaleString()}\n\n`;
          }

          responseMessage += `**🎯 Visualization Details:**\n`;
          responseMessage += `- URL: ${visualization.url || 'Generated dashboard URL'}\n`;
          responseMessage += `- Sharing: ${visualization.sharingEnabled ? 'Enabled' : 'Disabled'}\n`;
          responseMessage += `- Export Formats: ${visualization.exportFormats?.join(', ')}\n`;
          responseMessage += `- Auto-refresh: ${visualization.autoRefresh ? 'Enabled' : 'Disabled'}\n`;

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle ML Insights
      for (const pattern of insightsPatterns) {
        if (pattern.test(input)) {
          const mlTool = new MLInsightsTool(this.tenantId, this.userId);
          toolsUsed.push('ml_insights');

          // Determine analysis type
          let analysisType = 'pattern_recognition';
          if (input.toLowerCase().includes('cluster')) analysisType = 'clustering';
          else if (input.toLowerCase().includes('classification')) analysisType = 'classification';
          else if (input.toLowerCase().includes('regression')) analysisType = 'regression';
          else if (input.toLowerCase().includes('correlation')) analysisType = 'correlation_analysis';
          else if (input.toLowerCase().includes('anomaly')) analysisType = 'anomaly_detection';

          // Extract focus area
          let focusArea = 'overall';
          if (input.toLowerCase().includes('candidate')) focusArea = 'candidates';
          else if (input.toLowerCase().includes('recruiter')) focusArea = 'recruiters';
          else if (input.toLowerCase().includes('job') || input.toLowerCase().includes('role')) focusArea = 'jobs';
          else if (input.toLowerCase().includes('skill')) focusArea = 'skills';
          else if (input.toLowerCase().includes('performance')) focusArea = 'performance';

          const result = await mlTool._call({
            analysisType,
            focusArea,
            includeFeatureImportance: true,
            generateRecommendations: true,
            confidenceThreshold: 0.8,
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

          const analysis = data.analysis;
          let responseMessage = `🤖 **Machine Learning Analysis Results**\n\n`;
          responseMessage += `**Analysis Type**: ${analysisType.replace('_', ' ').toUpperCase()}\n`;
          responseMessage += `**Focus Area**: ${focusArea.toUpperCase()}\n`;
          responseMessage += `**Confidence Level**: ${analysis.confidence}%\n`;
          responseMessage += `**Data Points**: ${analysis.dataPoints?.toLocaleString()}\n\n`;

          if (analysis.patterns && analysis.patterns.length > 0) {
            responseMessage += `**🔍 Discovered Patterns:**\n`;
            analysis.patterns.forEach((pattern: any, i: number) => {
              responseMessage += `${i + 1}. **${pattern.title}**\n`;
              responseMessage += `   - Description: ${pattern.description}\n`;
              responseMessage += `   - Strength: ${pattern.strength}/10\n`;
              responseMessage += `   - Statistical Significance: ${pattern.significance}%\n`;
              if (pattern.examples) {
                responseMessage += `   - Examples: ${pattern.examples.slice(0, 2).join(', ')}\n`;
              }
              responseMessage += `\n`;
            });
          }

          if (analysisType === 'clustering' && analysis.clusters) {
            responseMessage += `**🎯 Identified Clusters:**\n`;
            analysis.clusters.forEach((cluster: any, i: number) => {
              responseMessage += `${i + 1}. **${cluster.name}** (${cluster.size} members)\n`;
              responseMessage += `   - Key Characteristics: ${cluster.characteristics.join(', ')}\n`;
              responseMessage += `   - Success Rate: ${cluster.successRate}%\n`;
              responseMessage += `\n`;
            });
          }

          if (analysis.featureImportance && analysis.featureImportance.length > 0) {
            responseMessage += `**📊 Most Important Factors:**\n`;
            analysis.featureImportance.slice(0, 5).forEach((feature: any, i: number) => {
              responseMessage += `${i + 1}. **${feature.name}**: ${feature.importance}% impact\n`;
              if (feature.description) {
                responseMessage += `   ${feature.description}\n`;
              }
            });
            responseMessage += `\n`;
          }

          if (analysis.correlations && analysis.correlations.length > 0) {
            responseMessage += `**🔗 Key Correlations:**\n`;
            analysis.correlations.forEach((correlation: any, i: number) => {
              const strength = correlation.value > 0.7 ? 'Strong' : correlation.value > 0.4 ? 'Moderate' : 'Weak';
              responseMessage += `${i + 1}. **${correlation.variables.join(' ↔ ')}**\n`;
              responseMessage += `   - Correlation: ${correlation.value.toFixed(2)} (${strength})\n`;
              responseMessage += `   - Interpretation: ${correlation.interpretation}\n\n`;
            });
          }

          if (analysis.recommendations && analysis.recommendations.length > 0) {
            responseMessage += `**💡 AI-Generated Recommendations:**\n`;
            analysis.recommendations.forEach((rec: any, i: number) => {
              responseMessage += `${i + 1}. **${rec.title}**\n`;
              responseMessage += `   - Action: ${rec.action}\n`;
              responseMessage += `   - Expected Impact: ${rec.expectedImpact}\n`;
              responseMessage += `   - Priority: ${rec.priority}\n`;
              responseMessage += `   - Confidence: ${rec.confidence}%\n\n`;
            });
          }

          responseMessage += `**🧠 Model Information:**\n`;
          responseMessage += `- Algorithm: ${analysis.modelInfo.algorithm}\n`;
          responseMessage += `- Accuracy: ${analysis.modelInfo.accuracy}%\n`;
          responseMessage += `- Training Time: ${analysis.modelInfo.trainingTime}\n`;
          responseMessage += `- Feature Count: ${analysis.modelInfo.featureCount}\n`;
          responseMessage += `- Cross-validation Score: ${analysis.modelInfo.cvScore}%\n`;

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
      console.error('Predictive analytics agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred during predictive analytics",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}
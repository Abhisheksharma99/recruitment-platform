import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig, SimpleAgentResponse } from "./simple-agent";
import { 
  DocumentAnalyzerTool, 
  ImageProcessorTool, 
  VideoAnalyzerTool 
} from "./tools/multimodal-tools";

export class MultiModalAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.2,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new DocumentAnalyzerTool(tenantId, userId),
      new ImageProcessorTool(tenantId, userId),
      new VideoAnalyzerTool(tenantId, userId),
    ];

    const systemPrompt = `
You are a Multi-Modal Processing Agent for a recruitment platform. Your primary role is to analyze and process various types of media content including documents, images, and videos for recruitment purposes.

Your capabilities include:
1. Document Analysis - Advanced PDF, DOCX, and image document processing
2. Image Processing - Screenshot analysis, candidate photo processing, document scanning
3. Video Analysis - Interview video analysis, presentation evaluation, behavioral assessment
4. Content Extraction - Extract structured data from unstructured media

Key Functions:
- **Document Intelligence**: Extract structured information from resumes, cover letters, portfolios
- **Image Analysis**: Process candidate photos, certificates, work samples, UI/UX designs
- **Video Processing**: Analyze video interviews for sentiment, engagement, technical skills demonstration
- **Content Summarization**: Generate summaries and insights from multimedia content
- **Quality Assessment**: Evaluate media quality and provide improvement suggestions

Document Processing Types:
1. **Resume Analysis**: 
   - Extract candidate information, skills, experience
   - Identify education, certifications, achievements
   - Parse contact details and work history
   - Generate structured candidate profiles

2. **Portfolio Review**:
   - Analyze design portfolios, code samples, project documentation
   - Extract project descriptions, technologies used
   - Assess creativity and technical competence
   - Generate portfolio summaries

3. **Certificate Validation**:
   - Verify educational and professional certificates
   - Extract institution names, dates, qualifications
   - Check for authenticity indicators
   - Flag potential concerns

Image Processing Types:
1. **Candidate Photos**: 
   - Professional headshot analysis for applications
   - Extract metadata and quality assessment
   - Suggest improvements for profile photos

2. **Work Samples**:
   - UI/UX design analysis and feedback
   - Architecture diagrams and technical drawings
   - Creative work evaluation and scoring

3. **Document Scanning**:
   - Convert scanned documents to structured data
   - OCR processing with high accuracy
   - Handle multiple languages and formats

Video Analysis Types:
1. **Interview Assessment**:
   - Analyze candidate engagement and confidence
   - Evaluate communication skills and presentation
   - Detect technical demonstration competency
   - Generate behavioral insights and recommendations

2. **Presentation Review**:
   - Assess technical presentations and demos
   - Evaluate problem-solving approaches
   - Analyze visual aids and delivery style

3. **Recorded Responses**:
   - Process asynchronous video responses
   - Extract key points and themes
   - Compare against role requirements

Processing Guidelines:
- Always maintain candidate privacy and data security
- Provide objective, bias-free analysis
- Extract only relevant professional information
- Generate actionable insights for recruiters
- Handle sensitive information with appropriate care

Output Formats:
- Structured JSON data for integration
- Human-readable summaries for recruiters
- Comparative analysis reports
- Quality scores and recommendations

Example interactions:
- "Analyze this resume PDF and extract candidate information"
- "Process this video interview for technical competency"
- "Extract project details from this design portfolio"
- "Analyze candidate's presentation video"
- "Process these certificate images for validation"
- "Generate summary from multiple document types"

Current tenant: ${tenantId}
Current user: ${userId}

Always provide comprehensive, accurate analysis while respecting privacy and maintaining professional standards.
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
    return "MultiModalAgent";
  }

  getDescription(): string {
    return "Advanced multi-modal processing agent for documents, images, and videos. Provides intelligent content analysis, extraction, and insights for recruitment workflows.";
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const toolsUsed: string[] = [];

    try {
      // Document processing patterns
      const documentPatterns = [
        /(?:analyze|process|extract|parse).*(?:document|pdf|docx|file)/i,
        /(?:resume|cv).*(?:analysis|processing|extraction)/i,
        /(?:extract|get|parse).*(?:information|data).*(?:from|in)\s*(?:document|file|pdf)/i,
      ];

      // Image processing patterns
      const imagePatterns = [
        /(?:analyze|process).*(?:image|photo|picture|screenshot)/i,
        /(?:extract|read|scan).*(?:from|in)\s*(?:image|photo|picture)/i,
        /portfolio.*(?:analysis|review|processing)/i,
        /certificate.*(?:validation|verification|check)/i,
      ];

      // Video processing patterns
      const videoPatterns = [
        /(?:analyze|process|review).*(?:video|interview|presentation)/i,
        /(?:assessment|evaluation).*video/i,
        /interview.*(?:analysis|processing|evaluation)/i,
        /video.*(?:summary|insights|feedback)/i,
      ];

      // Handle Document Processing
      for (const pattern of documentPatterns) {
        if (pattern.test(input)) {
          const documentTool = new DocumentAnalyzerTool(this.tenantId, this.userId);
          toolsUsed.push('document_analyzer');

          // Determine document type
          let docType = 'general';
          if (input.toLowerCase().includes('resume') || input.toLowerCase().includes('cv')) {
            docType = 'resume';
          } else if (input.toLowerCase().includes('portfolio')) {
            docType = 'portfolio';
          } else if (input.toLowerCase().includes('certificate')) {
            docType = 'certificate';
          }

          // Extract extraction preferences
          let extractionType = 'full';
          if (input.toLowerCase().includes('summary') || input.toLowerCase().includes('summarize')) {
            extractionType = 'summary';
          } else if (input.toLowerCase().includes('structured') || input.toLowerCase().includes('data')) {
            extractionType = 'structured';
          }

          // For demo purposes, simulate file processing
          const result = await documentTool._call({
            documentType: docType,
            extractionType,
            includeMetadata: true,
            generateSummary: true,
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
          let responseMessage = `📄 **Document Analysis Complete**\n\n`;
          responseMessage += `**Document Type**: ${docType.toUpperCase()}\n`;
          responseMessage += `**Processing Status**: ${analysis.status}\n`;
          responseMessage += `**Confidence Score**: ${analysis.confidence}%\n\n`;

          if (analysis.extractedData) {
            responseMessage += `**📊 Extracted Information:**\n`;
            if (docType === 'resume') {
              const candidate = analysis.extractedData.candidate;
              responseMessage += `- **Name**: ${candidate?.name || 'Not found'}\n`;
              responseMessage += `- **Email**: ${candidate?.email || 'Not found'}\n`;
              responseMessage += `- **Phone**: ${candidate?.phone || 'Not found'}\n`;
              responseMessage += `- **Experience**: ${candidate?.totalExperience || 'Not specified'} years\n`;
              responseMessage += `- **Skills**: ${candidate?.skills?.slice(0, 5).join(', ') || 'Not listed'}${candidate?.skills?.length > 5 ? "..." : ''}\n`;
              responseMessage += `- **Education**: ${candidate?.education?.degree || 'Not specified'} from ${candidate?.education?.institution || 'Unknown'}\n`;
            } else if (docType === 'portfolio') {
              responseMessage += `- **Projects Found**: ${analysis.extractedData.projectCount}\n`;
              responseMessage += `- **Technologies**: ${analysis.extractedData.technologies?.join(', ')}\n`;
              responseMessage += `- **Portfolio Quality**: ${analysis.extractedData.qualityScore}/100\n`;
            }
            responseMessage += `\n`;
          }

          if (analysis.summary) {
            responseMessage += `**📝 Summary:**\n${analysis.summary}\n\n`;
          }

          if (analysis.recommendations && analysis.recommendations.length > 0) {
            responseMessage += `**💡 Recommendations:**\n`;
            analysis.recommendations.forEach((rec: string, i: number) => {
              responseMessage += `${i + 1}. ${rec}\n`;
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

      // Handle Image Processing
      for (const pattern of imagePatterns) {
        if (pattern.test(input)) {
          const imageTool = new ImageProcessorTool(this.tenantId, this.userId);
          toolsUsed.push('image_processor');

          // Determine image type
          let imageType = 'general';
          if (input.toLowerCase().includes('portfolio')) imageType = 'portfolio';
          else if (input.toLowerCase().includes('certificate')) imageType = 'certificate';
          else if (input.toLowerCase().includes('photo') || input.toLowerCase().includes('headshot')) imageType = 'candidate_photo';
          else if (input.toLowerCase().includes('screenshot')) imageType = 'screenshot';

          const result = await imageTool._call({
            imageType,
            analysisDepth: 'detailed',
            extractText: true,
            qualityCheck: true,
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
          let responseMessage = `🖼️ **Image Analysis Complete**\n\n`;
          responseMessage += `**Image Type**: ${imageType.toUpperCase()}\n`;
          responseMessage += `**Processing Status**: ${analysis.status}\n`;
          responseMessage += `**Quality Score**: ${analysis.qualityScore}/100\n\n`;

          if (analysis.extractedText) {
            responseMessage += `**📝 Extracted Text:**\n"${analysis.extractedText.substring(0, 200)}${analysis.extractedText.length > 200 ? "..." : ''}"\n\n`;
          }

          if (analysis.metadata) {
            responseMessage += `**🔍 Image Details:**\n`;
            responseMessage += `- **Dimensions**: ${analysis.metadata.width}x${analysis.metadata.height}px\n`;
            responseMessage += `- **Format**: ${analysis.metadata.format}\n`;
            responseMessage += `- **File Size**: ${analysis.metadata.size} KB\n\n`;
          }

          if (analysis.insights && analysis.insights.length > 0) {
            responseMessage += `**💡 Insights:**\n`;
            analysis.insights.forEach((insight: string, i: number) => {
              responseMessage += `${i + 1}. ${insight}\n`;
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

      // Handle Video Processing
      for (const pattern of videoPatterns) {
        if (pattern.test(input)) {
          const videoTool = new VideoAnalyzerTool(this.tenantId, this.userId);
          toolsUsed.push('video_analyzer');

          // Determine video type
          let videoType = 'general';
          if (input.toLowerCase().includes('interview')) videoType = 'interview';
          else if (input.toLowerCase().includes('presentation')) videoType = 'presentation';
          else if (input.toLowerCase().includes('demo')) videoType = 'demo';

          // Determine analysis focus
          let analysisFocus = 'comprehensive';
          if (input.toLowerCase().includes('technical')) analysisFocus = 'technical';
          else if (input.toLowerCase().includes('behavioral')) analysisFocus = 'behavioral';
          else if (input.toLowerCase().includes('communication')) analysisFocus = 'communication';

          const result = await videoTool._call({
            videoType,
            analysisFocus,
            generateTranscript: true,
            assessBehavior: true,
            extractInsights: true,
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
          let responseMessage = `🎥 **Video Analysis Complete**\n\n`;
          responseMessage += `**Video Type**: ${videoType.toUpperCase()}\n`;
          responseMessage += `**Analysis Focus**: ${analysisFocus.toUpperCase()}\n`;
          responseMessage += `**Duration**: ${analysis.duration} minutes\n`;
          responseMessage += `**Processing Status**: ${analysis.status}\n\n`;

          if (analysis.scores) {
            responseMessage += `**📊 Assessment Scores:**\n`;
            responseMessage += `- **Overall Performance**: ${analysis.scores.overall}/100\n`;
            responseMessage += `- **Communication**: ${analysis.scores.communication}/100\n`;
            responseMessage += `- **Technical Competency**: ${analysis.scores.technical}/100\n`;
            responseMessage += `- **Engagement Level**: ${analysis.scores.engagement}/100\n`;
            responseMessage += `- **Confidence**: ${analysis.scores.confidence}/100\n\n`;
          }

          if (analysis.transcript) {
            responseMessage += `**📝 Key Transcript Highlights:**\n"${analysis.transcript.substring(0, 300)}${analysis.transcript.length > 300 ? "..." : ""}"\n\n`;
          }

          if (analysis.behavioralInsights && analysis.behavioralInsights.length > 0) {
            responseMessage += `**🧠 Behavioral Insights:**\n`;
            analysis.behavioralInsights.forEach((insight: string, i: number) => {
              responseMessage += `${i + 1}. ${insight}\n`;
            });
            responseMessage += `\n`;
          }

          if (analysis.recommendations && analysis.recommendations.length > 0) {
            responseMessage += `**💡 Recommendations:**\n`;
            analysis.recommendations.forEach((rec: string, i: number) => {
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

      // Use the parent execute method for complex requests
      return await super.execute(input, sessionId);

    } catch (error) {
      console.error('Multi-modal agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred during multi-modal processing",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}
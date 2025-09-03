import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig } from "./simple-agent";
import { ResumeParserTool } from "./tools/resume-parser-tool";
import { CreateCandidateTool } from "./tools/database-tools";
import { SimpleAgentResponse } from "./simple-agent";

export class ResumeProcessorAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new ResumeParserTool(),
      new CreateCandidateTool(tenantId, userId),
    ];

    const systemPrompt = `
You are a Resume Processing Agent for a recruitment platform. Your primary role is to process resume files and create candidate records in the database.

Your capabilities include:
1. Parsing resume files (PDF, DOCX, TXT) to extract structured information
2. Creating new candidate records in the database with parsed information
3. Validating and cleaning extracted data
4. Providing feedback on the parsing quality and any issues found

Guidelines:
- Always validate extracted information before creating a candidate record
- If critical information is missing (like name or email), ask the user for clarification
- Provide clear feedback on what information was successfully extracted
- If parsing fails, explain what went wrong and suggest alternatives
- Ensure data quality by cleaning and standardizing extracted information
- Handle multiple resume formats gracefully

Workflow for processing resumes:
1. Parse the resume file to extract structured data
2. Validate the extracted information
3. Create a candidate record in the database
4. Provide a summary of the created candidate

Example interactions:
- "Process this resume file and add the candidate to the database"
- "Parse this resume and tell me what information you found"
- "Add this candidate from their resume to the system"

Current tenant: ${tenantId}
Current user: ${userId}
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
    return "ResumeProcessorAgent";
  }

  getDescription(): string {
    return "Specialized agent for processing resume files and creating candidate records. Can parse PDF, DOCX, and TXT files to extract candidate information.";
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const startTime = Date.now();
    const toolsUsed: string[] = [];

    try {
      // Check if the message contains resume file information
      const resumeFileMatch = input.match(/ResumeFile: (.+?)\nFileName: (.+?)(?:\n|$)/);
      
      if (resumeFileMatch) {
        const [, filePath, fileName] = resumeFileMatch;
        
        console.log(`Processing resume file: ${fileName} at ${filePath}`);
        
        // Step 1: Parse the resume
        const resumeParserTool = new ResumeParserTool();
        toolsUsed.push('parse_resume');
        
        let parseResult;
        try {
          parseResult = await resumeParserTool._call({ filePath, fileName });
          console.log('Resume parse result:', parseResult);
        } catch (parseError) {
          console.error('Resume parsing failed:', parseError);
          return {
            success: false,
            output: "",
            error: `Failed to parse resume: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`,
            tokensUsed: this.estimateTokenUsage(input, ""),
          };
        }

        let parsedData;
        try {
          const parseResultObj = JSON.parse(parseResult);
          if (!parseResultObj.success) {
            return {
              success: false,
              output: "",
              error: `Resume parsing failed: ${parseResultObj.error}`,
              tokensUsed: this.estimateTokenUsage(input, parseResult),
            };
          }
          parsedData = parseResultObj.data;
        } catch (jsonError) {
          console.error('Failed to parse resume tool result:', jsonError);
          return {
            success: false,
            output: "",
            error: "Failed to process resume parsing results",
            tokensUsed: this.estimateTokenUsage(input, parseResult || ""),
          };
        }

        // Step 2: Create candidate from parsed data
        const createCandidateTool = new CreateCandidateTool(this.tenantId, this.userId);
        toolsUsed.push('create_candidate');

        const candidateData = {
          name: parsedData.name || 'Unknown',
          email: parsedData.email || '',
          phone: parsedData.phone || '',
          location: parsedData.location || '',
          skills: parsedData.skills || [],
          experience: parsedData.experienceYears || 0,
          resumeUrl: parsedData.resumeUrl || '',
          linkedinUrl: parsedData.linkedinUrl || '',
          githubUrl: parsedData.githubUrl || '',
          portfolioUrl: parsedData.portfolioUrl || '',
        };

        if (!candidateData.email) {
          return {
            success: false,
            output: "",
            error: "Cannot create candidate without email address. Please ensure the resume contains contact information.",
            tokensUsed: this.estimateTokenUsage(input, parseResult),
          };
        }

        let createResult;
        try {
          createResult = await createCandidateTool._call(candidateData);
          console.log('Candidate creation result:', createResult);
        } catch (createError) {
          console.error('Candidate creation failed:', createError);
          return {
            success: false,
            output: "",
            error: `Failed to create candidate: ${createError instanceof Error ? createError.message : 'Unknown error'}`,
            tokensUsed: this.estimateTokenUsage(input, parseResult),
          };
        }

        // Parse the creation result
        let createResultObj;
        try {
          createResultObj = JSON.parse(createResult);
        } catch (jsonError) {
          console.error('Failed to parse candidate creation result:', jsonError);
          return {
            success: false,
            output: "",
            error: "Failed to process candidate creation results",
            tokensUsed: this.estimateTokenUsage(input, parseResult + createResult),
          };
        }

        if (!createResultObj.success) {
          return {
            success: false,
            output: "",
            error: `Failed to create candidate: ${createResultObj.error}`,
            tokensUsed: this.estimateTokenUsage(input, parseResult + createResult),
          };
        }

        // Step 3: Generate success response
        const successMessage = `✅ **Resume Processing Complete**

**Candidate Created Successfully:**
- **Name:** ${candidateData.name}
- **Email:** ${candidateData.email}
- **Phone:** ${candidateData.phone || 'Not provided'}
- **Location:** ${candidateData.location || 'Not specified'}
- **Experience:** ${candidateData.experience} years
- **Skills:** ${candidateData.skills.length > 0 ? candidateData.skills.join(', ') : 'None specified'}

**File Processed:** ${fileName}

The candidate has been successfully added to your database and is now available for job matching and recruitment activities.`;

        return {
          success: true,
          output: successMessage,
          toolsUsed,
          tokensUsed: this.estimateTokenUsage(input, parseResult + createResult + successMessage),
        };

      } else {
        // No file provided, use the parent execute method for general resume processing questions
        return await super.execute(input, sessionId);
      }

    } catch (error) {
      console.error('Resume processor agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred during resume processing",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}
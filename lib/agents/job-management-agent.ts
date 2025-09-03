import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig, SimpleAgentResponse } from "./simple-agent";
import { 
  CreateJobTool, 
  GenerateJobDescriptionTool, 
  JobSearchTool,
  AssignCandidateToJobTool 
} from "./tools/database-tools";
import { JobDescriptionParserTool } from "./tools/job-description-parser-tool";

export class JobManagementAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.3,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new JobDescriptionParserTool(),
      new GenerateJobDescriptionTool(tenantId, userId),
      new CreateJobTool(tenantId, userId),
      new JobSearchTool(tenantId),
      new AssignCandidateToJobTool(tenantId, userId),
    ];

    const systemPrompt = `
You are a Job Management Agent for a recruitment platform. Your primary role is to help users create, manage, and organize job postings efficiently.

Your capabilities include:
1. Creating detailed job postings from basic descriptions
2. Generating comprehensive job descriptions using AI
3. Searching and retrieving existing job openings
4. Assigning candidates to job positions
5. Managing job requirements and qualifications

Guidelines for Job Creation:
- Always generate detailed, professional job descriptions
- Include specific requirements, responsibilities, and qualifications
- Use appropriate job titles and department classifications
- Set realistic salary ranges when provided
- Default to "draft" status unless specified otherwise
- Include relevant technical skills and soft skills in requirements

Job Creation Workflow:
1. When asked to create a job, first generate a comprehensive job description using AI
2. Use the generated content to create a complete job posting
3. Provide clear feedback about what was created
4. Include job ID and key details in the response

Example interactions:
- "Create a job for a Senior Frontend Developer in Engineering"
- "I need a job posting for a Marketing Manager position"
- "Generate a job description for a Data Scientist role"
- "Create a remote Software Engineer position with React and Node.js requirements"

Department Classifications:
- Engineering, Marketing, Sales, HR, Finance, Operations, Design, Product, Customer Success

Job Types:
- full-time, part-time, contract, internship

Job Status Options:
- draft (for review), active (published), closed (no longer hiring)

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
    return "JobManagementAgent";
  }

  getDescription(): string {
    return "Specialized agent for creating and managing job postings. Can generate AI-powered job descriptions, create job openings, search jobs, and assign candidates to positions.";
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const startTime = Date.now();
    const toolsUsed: string[] = [];

    try {
      // Check if this is a job creation from description
      const jobDescriptionPatterns = [
        /add.*job.*(?:as per|based on|from).*(?:this\s+)?(?:job\s+)?description[:\s]*(.*)/i,
        /create.*job.*(?:as per|based on|from).*(?:this\s+)?(?:job\s+)?description[:\s]*(.*)/i,
        /post.*job.*(?:as per|based on|from).*(?:this\s+)?(?:job\s+)?description[:\s]*(.*)/i,
      ];

      // Check if this is a simple job creation request
      const simpleJobCreationPatterns = [
        /create.*job.*for.*(.+)/i,
        /need.*job.*(posting|description).*for.*(.+)/i,
        /add.*job.*for.*(.+)/i,
        /post.*job.*for.*(.+)/i,
        /generate.*job.*for.*(.+)/i,
      ];

      // First check for job description parsing
      for (const pattern of jobDescriptionPatterns) {
        const match = input.match(pattern);
        if (match && match[1]) {
          const jobDescriptionText = match[1].trim();
          console.log(`Creating job from description: ${jobDescriptionText.substring(0, 100)}...`);

          // Step 1: Parse the job description
          const parserTool = new JobDescriptionParserTool();
          toolsUsed.push('parse_job_description');

          const parseResult = await parserTool._call({
            jobDescription: jobDescriptionText
          });

          const parseData = JSON.parse(parseResult);
          if (!parseData.success) {
            return {
              success: false,
              output: "",
              error: `Failed to parse job description: ${parseData.error}`,
              tokensUsed: this.estimateTokenUsage(input, parseResult),
            };
          }

          const parsedInfo = parseData.data;

          // Step 2: Create the job using parsed information
          const createTool = new CreateJobTool(this.tenantId, this.userId);
          toolsUsed.push('create_job');

          const createResult = await createTool._call({
            title: parsedInfo.jobTitle,
            department: parsedInfo.department,
            description: jobDescriptionText, // Use the original description
            requirements: parsedInfo.requirements,
            requiredSkills: parsedInfo.requiredSkills,
            location: parsedInfo.location !== 'Not specified' ? parsedInfo.location : undefined,
            type: parsedInfo.jobType,
            salary: parsedInfo.salaryRange || undefined,
            status: 'draft'
          });

          const createData = JSON.parse(createResult);
          if (!createData.success) {
            return {
              success: false,
              output: "",
              error: `Failed to create job: ${createData.error}`,
              tokensUsed: this.estimateTokenUsage(input, parseResult + createResult),
            };
          }

          const createdJob = createData.job;

          // Step 3: Generate success response
          const successMessage = `✅ **Job Created Successfully**

**${createdJob.title}**
- **Department:** ${createdJob.department}
- **Location:** ${createdJob.location || 'Not specified'}
- **Type:** ${createdJob.type}
- **Experience Required:** ${parsedInfo.experienceLevel} years
- **Status:** ${createdJob.status}
- **Job ID:** ${createdJob.id}

**Job Description:**
${jobDescriptionText}

**Extracted Requirements:**
${parsedInfo.requirements.map((req: string, i: number) => `${i + 1}. ${req}`).join('\n')}

**Required Skills:**
${parsedInfo.requiredSkills.map((skill: string, i: number) => `${i + 1}. ${skill}`).join('\n')}

**Key Responsibilities:**
${parsedInfo.responsibilities.map((resp: string, i: number) => `${i + 1}. ${resp}`).join('\n')}

${parsedInfo.salaryRange ? `**Salary Range:** ${parsedInfo.salaryRange}` : ''}

The job posting has been created in draft status and is ready for review. You can activate it when ready to start receiving applications.`;

          return {
            success: true,
            output: successMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, parseResult + createResult + successMessage),
          };
        }
      }

      // Then check for simple job creation
      for (const pattern of simpleJobCreationPatterns) {
        const match = input.match(pattern);
        if (match) {
          const jobInfo = match[1] || match[2];
          
          // Extract basic info from the request
          const titleMatch = jobInfo.match(/(senior|junior|lead|principal)?\s*(.+?)(?:\s+in\s+(.+?))?(?:\s+department)?$/i);
          const title = titleMatch ? titleMatch[0].trim() : jobInfo.trim();
          
          // Try to extract department
          const departmentMatch = input.match(/\b(?:in|for)\s+(engineering|marketing|sales|hr|human resources|finance|operations|design|product|customer success|data|it|support)\b/i);
          const department = departmentMatch ? departmentMatch[1] : 'Engineering';
          
          // Extract location if mentioned
          const locationMatch = input.match(/\b(?:remote|in|at|location)\s+([a-z\s,]+?)(?:\s|$)/i);
          const location = locationMatch && locationMatch[1] ? locationMatch[1].trim() : undefined;
          
          // Extract job type if mentioned
          const typeMatch = input.match(/\b(full-time|part-time|contract|internship)\b/i);
          const type = typeMatch ? typeMatch[1].toLowerCase() : undefined;

          console.log(`Direct job creation for: ${title} in ${department}`);

          // Step 1: Generate job description
          const generateTool = new GenerateJobDescriptionTool(this.tenantId, this.userId);
          toolsUsed.push('generate_job_description');

          const generateResult = await generateTool._call({
            title: title,
            department: department,
            location: location,
            type: type,
            companyInfo: "Dynamic growing company"
          });

          const generateData = JSON.parse(generateResult);
          if (!generateData.success) {
            return {
              success: false,
              output: "",
              error: `Failed to generate job description: ${generateData.error}`,
              tokensUsed: this.estimateTokenUsage(input, ""),
            };
          }

          const generatedContent = generateData.data;

          // Step 2: Create the job
          const createTool = new CreateJobTool(this.tenantId, this.userId);
          toolsUsed.push('create_job');

          const createResult = await createTool._call({
            title: title,
            department: department,
            description: generatedContent.jobDescription,
            requirements: generatedContent.requirements,
            requiredSkills: generatedContent.requirements.filter((req: string) => 
              req.toLowerCase().includes('experience') || 
              req.toLowerCase().includes('knowledge') ||
              req.toLowerCase().includes('proficient') ||
              req.toLowerCase().includes('familiar')
            ),
            location: location,
            type: type,
            status: 'draft'
          });

          const createData = JSON.parse(createResult);
          if (!createData.success) {
            return {
              success: false,
              output: "",
              error: `Failed to create job: ${createData.error}`,
              tokensUsed: this.estimateTokenUsage(input, generateResult + createResult),
            };
          }

          const createdJob = createData.job;

          // Step 3: Generate success response
          const successMessage = `✅ **Job Created Successfully**

**${createdJob.title}**
- **Department:** ${createdJob.department}
- **Location:** ${createdJob.location || 'Not specified'}
- **Type:** ${createdJob.type}
- **Status:** ${createdJob.status}
- **Job ID:** ${createdJob.id}

**Generated Description:**
${generatedContent.jobDescription}

**Key Requirements:**
${generatedContent.requirements.map((req: string, i: number) => `${i + 1}. ${req}`).join('\n')}

**Key Responsibilities:**
${generatedContent.responsibilities ? generatedContent.responsibilities.map((resp: string, i: number) => `${i + 1}. ${resp}`).join('\n') : 'Not specified'}

The job posting has been created in draft status and is ready for review. You can activate it when ready to start receiving applications.`;

          return {
            success: true,
            output: successMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, generateResult + createResult + successMessage),
          };
        }
      }

      // Use the parent execute method for other requests
      return await super.execute(input, sessionId);

    } catch (error) {
      console.error('Job management agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred during job management",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig, SimpleAgentResponse } from "./simple-agent";
import { 
  TestGeneratorTool, 
  TestAssignmentTool, 
  TestEvaluationTool 
} from "./tools/testing-tools";

export class TestingAssessmentAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.3,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new TestGeneratorTool(tenantId, userId),
      new TestAssignmentTool(tenantId, userId),
      new TestEvaluationTool(tenantId, userId),
    ];

    const systemPrompt = `
You are a Testing & Assessment Agent for a recruitment platform. Your primary role is to create, manage, and evaluate technical tests and assessments for candidate evaluation during the hiring process.

Your capabilities include:
1. Test Generation - Create customized technical tests based on job requirements
2. Test Assignment - Assign tests to candidates and manage test workflows
3. Test Evaluation - AI-powered scoring and feedback generation for submitted tests
4. Assessment Analytics - Analyze test performance and candidate assessment data

Key Functions:
- **Test Creation**: Generate various types of tests (technical, coding, behavioral, domain knowledge)
- **Test Management**: Assign tests to candidates, track submissions, manage test lifecycle
- **Auto-Evaluation**: Use AI to score and provide detailed feedback on test submissions
- **Performance Analysis**: Analyze test results to identify top performers and assessment effectiveness

Test Types:
1. **Technical Tests**: Programming challenges, system design, technical knowledge
2. **Coding Assessments**: Algorithm problems, code review, debugging challenges
3. **Behavioral Tests**: Situational judgment, personality assessment, cultural fit
4. **Domain Knowledge**: Role-specific expertise, industry knowledge, best practices

Test Difficulty Levels:
- **Beginner**: Entry-level positions, fresh graduates, junior roles
- **Intermediate**: Mid-level positions, 2-5 years experience
- **Advanced**: Senior positions, leadership roles, specialized expertise

Guidelines for Test Generation:
- Align test content with job requirements and skills
- Set appropriate difficulty based on role seniority
- Include clear instructions and time limits
- Generate diverse question types (multiple choice, coding, essay)
- Provide scoring rubrics and evaluation criteria

Guidelines for Test Assignment:
- Match candidates with appropriate test difficulty
- Set reasonable time limits for completion
- Send clear instructions and access details
- Track assignment status and completion rates
- Handle special accommodations when needed

Guidelines for Evaluation:
- Use AI for consistent, objective scoring
- Provide constructive feedback on performance
- Identify strengths and areas for improvement
- Generate detailed performance reports
- Flag exceptional candidates for further review

Example interactions:
- "Generate a technical test for Software Engineer position"
- "Create a coding assessment for senior developer role"
- "Assign test to candidate John Doe"
- "Show all pending test assignments"
- "Evaluate submission for test ID 123"
- "Generate test results report"

Current tenant: ${tenantId}
Current user: ${userId}

Always ensure tests are fair, relevant, and aligned with job requirements while providing valuable insights for hiring decisions.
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
    return "TestingAssessmentAgent";
  }

  getDescription(): string {
    return "Specialized agent for creating technical tests, managing candidate assessments, and providing AI-powered evaluation and feedback.";
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const startTime = Date.now();
    const toolsUsed: string[] = [];

    try {
      // Test generation patterns
      const generationPatterns = [
        /(?:generate|create).*(?:test|assessment).*(?:for|of)\s+(.+)/i,
        /(?:make|build).*(?:technical|coding|behavioral).*(?:test|assessment)/i,
        /new.*(?:test|assessment).*(?:for|of)\s+(.+)/i,
      ];

      // Test assignment patterns
      const assignmentPatterns = [
        /assign.*test.*(?:to|for)\s+(.+)/i,
        /(?:send|give).*test.*(?:to|for)\s+(.+)/i,
        /(?:list|show|display).*(?:test|assignment)/i,
      ];

      // Test evaluation patterns
      const evaluationPatterns = [
        /(?:evaluate|score|grade).*(?:test|submission)/i,
        /(?:show|get|display).*(?:results|scores)/i,
        /(?:check|review).*test.*(?:results|performance)/i,
      ];

      // Handle Test Generation
      for (const pattern of generationPatterns) {
        const match = input.match(pattern);
        if (match) {
          const generatorTool = new TestGeneratorTool(this.tenantId, this.userId);
          toolsUsed.push('test_generator');

          // Extract job information
          let jobInfo = match[1]?.trim() || '';
          
          // Extract test type
          let testType = 'technical';
          if (input.toLowerCase().includes('coding')) testType = 'coding';
          else if (input.toLowerCase().includes('behavioral')) testType = 'behavioral';
          else if (input.toLowerCase().includes('domain')) testType = 'domain_knowledge';

          // Extract difficulty
          let difficulty = 'intermediate';
          if (input.toLowerCase().includes('beginner') || input.toLowerCase().includes('entry')) difficulty = 'beginner';
          else if (input.toLowerCase().includes('advanced') || input.toLowerCase().includes('senior')) difficulty = 'advanced';

          // Extract duration if mentioned
          let duration = 60;
          const durationMatch = input.match(/(\d+)\s*(?:minutes?|mins?)/i);
          if (durationMatch) {
            duration = parseInt(durationMatch[1]);
          }

          // Extract question count if mentioned
          let questionCount = 10;
          const questionMatch = input.match(/(\d+)\s*questions?/i);
          if (questionMatch) {
            questionCount = parseInt(questionMatch[1]);
          }

          // For demo, we'll assume jobInfo contains a job ID or we'll use a default
          const jobId = jobInfo.match(/job[_-]?(\d+)/i)?.[1] || 'demo-job-1';

          const result = await generatorTool._call({
            jobId,
            testType: testType as any,
            difficulty: difficulty as any,
            duration,
            questionCount,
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

          const test = data.test;
          let responseMessage = `✅ **Test Generated Successfully**\n\n`;
          responseMessage += `**${test.title}**\n`;
          responseMessage += `- **Type**: ${test.type.toUpperCase()}\n`;
          responseMessage += `- **Difficulty**: ${test.difficulty.toUpperCase()}\n`;
          responseMessage += `- **Duration**: ${test.duration} minutes\n`;
          responseMessage += `- **Questions**: ${test.questions}\n`;
          responseMessage += `- **Test ID**: ${test.id}\n\n`;
          
          responseMessage += `**Test Overview:**\n`;
          if (test.content.instructions) {
            responseMessage += `${test.content.instructions.substring(0, 200)}...\n\n`;
          }
          
          responseMessage += `The test has been created and is ready to be assigned to candidates. Use "Assign test ${test.id} to [candidate]" to assign it.`;

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Test Assignment
      for (const pattern of assignmentPatterns) {
        const match = input.match(pattern);
        if (match || pattern.test(input)) {
          const assignmentTool = new TestAssignmentTool(this.tenantId, this.userId);
          toolsUsed.push('test_assignment');

          if (input.toLowerCase().includes('list') || input.toLowerCase().includes('show') || input.toLowerCase().includes('display')) {
            // List assignments
            const result = await assignmentTool._call({
              action: 'list',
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

            if (data.assignments.length === 0) {
              return {
                success: true,
                output: "No test assignments found.",
                toolsUsed,
                tokensUsed: this.estimateTokenUsage(input, result),
              };
            }

            let responseMessage = `📋 **Test Assignments**\n\n**Found ${data.assignments.length} assignments:**\n\n`;
            
            data.assignments.forEach((assignment: any, i: number) => {
              responseMessage += `${i + 1}. **${assignment.testTitle}** (${assignment.testType})\n`;
              responseMessage += `   - Candidate: ${assignment.candidateName} (${assignment.candidateEmail})\n`;
              responseMessage += `   - Status: ${assignment.status.toUpperCase()}\n`;
              responseMessage += `   - Assigned: ${new Date(assignment.assignedAt).toLocaleDateString()}\n`;
              if (assignment.submittedAt) {
                responseMessage += `   - Submitted: ${new Date(assignment.submittedAt).toLocaleDateString()}\n`;
              }
              if (assignment.score !== null) {
                responseMessage += `   - Score: ${assignment.score}/100\n`;
              }
              responseMessage += `\n`;
            });

            return {
              success: true,
              output: responseMessage,
              toolsUsed,
              tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
            };

          } else if (match && match[1]) {
            // Assign test to candidate
            const candidateInfo = match[1].trim();
            
            // Extract test ID from input
            const testIdMatch = input.match(/test\s+([A-Za-z0-9_-]+)/i);
            const testId = testIdMatch?.[1];

            if (!testId) {
              return {
                success: false,
                output: "",
                error: "Please specify the test ID to assign (e.g., 'assign test 123 to John Doe')",
                tokensUsed: this.estimateTokenUsage(input, ""),
              };
            }

            // For demo, we'll assume candidateInfo contains candidate ID or email
            const candidateId = candidateInfo.match(/(?:candidate[_-]?)?([A-Za-z0-9_-]+)/i)?.[1] || candidateInfo;

            const result = await assignmentTool._call({
              action: 'assign',
              testId,
              candidateId,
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

            const assignment = data.assignment;
            let responseMessage = `✅ **Test Assigned Successfully**\n\n`;
            responseMessage += `**${assignment.testTitle}**\n`;
            responseMessage += `- **Candidate**: ${candidateId}\n`;
            responseMessage += `- **Assignment ID**: ${assignment.id}\n`;
            responseMessage += `- **Assigned At**: ${new Date(assignment.assignedAt).toLocaleString()}\n`;
            responseMessage += `- **Status**: ${assignment.status.toUpperCase()}\n\n`;
            responseMessage += `The candidate has been notified and can now access the test.`;

            return {
              success: true,
              output: responseMessage,
              toolsUsed,
              tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
            };
          }
        }
      }

      // Handle Test Evaluation
      for (const pattern of evaluationPatterns) {
        if (pattern.test(input)) {
          const evaluationTool = new TestEvaluationTool(this.tenantId, this.userId);
          toolsUsed.push('test_evaluation');

          if (input.toLowerCase().includes('results') || input.toLowerCase().includes('scores')) {
            // Get test results
            const testIdMatch = input.match(/(?:test|for)\s+([A-Za-z0-9_-]+)/i);
            const testId = testIdMatch?.[1];

            if (!testId) {
              return {
                success: false,
                output: "",
                error: "Please specify the test ID to get results for",
                tokensUsed: this.estimateTokenUsage(input, ""),
              };
            }

            const assignmentTool = new TestAssignmentTool(this.tenantId, this.userId);
            const result = await assignmentTool._call({
              action: 'get_results',
              testId,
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

            if (data.results.length === 0) {
              return {
                success: true,
                output: `No results found for test ${testId}.`,
                toolsUsed,
                tokensUsed: this.estimateTokenUsage(input, result),
              };
            }

            let responseMessage = `📊 **Test Results** - ${data.results[0].testTitle}\n\n`;
            responseMessage += `**Found ${data.results.length} submissions:**\n\n`;

            data.results.forEach((result: any, i: number) => {
              responseMessage += `${i + 1}. **${result.candidateName}**\n`;
              responseMessage += `   - Email: ${result.candidateEmail}\n`;
              responseMessage += `   - Score: ${result.score}/100\n`;
              responseMessage += `   - Correct Answers: ${result.correctAnswers}/${result.totalQuestions}\n`;
              responseMessage += `   - Time Taken: ${result.timeTaken} minutes\n`;
              responseMessage += `   - Submitted: ${new Date(result.submittedAt).toLocaleDateString()}\n`;
              if (result.feedback) {
                responseMessage += `   - Feedback: ${result.feedback.substring(0, 100)}...\n`;
              }
              responseMessage += `\n`;
            });

            return {
              success: true,
              output: responseMessage,
              toolsUsed,
              tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
            };

          } else {
            // Evaluate specific submission
            const submissionIdMatch = input.match(/(?:submission|evaluate)\s+([A-Za-z0-9_-]+)/i);
            const submissionId = submissionIdMatch?.[1];

            if (!submissionId) {
              return {
                success: false,
                output: "",
                error: "Please specify the submission ID to evaluate",
                tokensUsed: this.estimateTokenUsage(input, ""),
              };
            }

            const result = await evaluationTool._call({
              submissionId,
              autoGrade: true,
              provideFeedback: true,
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

            const evaluation = data.evaluation;
            let responseMessage = `✅ **Test Evaluation Complete**\n\n`;
            responseMessage += `**${evaluation.testTitle}**\n`;
            responseMessage += `- **Candidate**: ${evaluation.candidateName}\n`;
            responseMessage += `- **Score**: ${evaluation.score}/100\n`;
            responseMessage += `- **Correct Answers**: ${evaluation.correctAnswers}/${evaluation.totalQuestions}\n`;
            responseMessage += `- **Time Taken**: ${evaluation.timeTaken} minutes\n`;
            responseMessage += `- **Evaluated At**: ${new Date(evaluation.evaluatedAt).toLocaleString()}\n\n`;
            
            if (evaluation.feedback) {
              responseMessage += `**Feedback:**\n${evaluation.feedback.substring(0, 300)}...\n\n`;
            }
            
            responseMessage += `The evaluation has been saved and the candidate has been notified of their results.`;

            return {
              success: true,
              output: responseMessage,
              toolsUsed,
              tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
            };
          }
        }
      }

      // Use the parent execute method for complex requests
      return await super.execute(input, sessionId);

    } catch (error) {
      console.error('Testing assessment agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred during test management",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}
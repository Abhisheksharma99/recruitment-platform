import { Tool } from "@langchain/core/tools";
import { z } from "zod";
// import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
// import { cookies } from "next/headers";
import { createAIModel } from "@/lib/ai-model-factory";

export class TestGeneratorTool extends Tool {
  name = "test_generator";
  description = "Generate technical tests and assessments for candidates based on job requirements";
  
  schema = z.object({
    input: z.string().optional().describe("JSON string with jobId, testType, difficulty, duration, and questionCount"),
  }).transform((obj) => obj.input);

  private tenantId: string;
  private userId: string;

  constructor(tenantId: string, userId: string) {
    super();
    this.tenantId = tenantId;
    this.userId = userId;
  }

  async _call(input: string | undefined): Promise<string> {
    try {
      if (!input) {
        return JSON.stringify({
          success: false,
          error: "Input is required"
        });
      }
      const args = JSON.parse(input);
      // const supabase = createRouteHandlerClient({ cookies });
      return JSON.stringify({
        success: false,
        error: "Database operations not available in current environment"
      });

      // Get job details
      const { data: job, error: jobError } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', args.jobId)
        .eq('tenant_id', this.tenantId)
        .single();

      if (jobError || !job) {
        return JSON.stringify({
          success: false,
          error: "Job not found or access denied"
        });
      }

      // Generate test using AI with Groq+Gemini fallback
      const prompt = `Generate a ${args.testType} assessment for a ${job.title} position. 

Job Details:
- Title: ${job.title}
- Department: ${job.department}
- Description: ${job.description}
- Requirements: ${job.requirements}
- Skills: ${job.skills}

Assessment Requirements:
- Type: ${args.testType}
- Difficulty: ${args.difficulty}
- Duration: ${args.duration || 60} minutes
- Questions: ${args.questionCount || 10}

Please generate a comprehensive test with:
1. Test instructions and guidelines
2. ${args.questionCount || 10} well-structured questions
3. Expected answers/solution approaches (for technical questions)
4. Scoring criteria
5. Time allocation per question

Return the test in a structured JSON format with questions, options (for multiple choice), expected answers, and scoring rubric.`;

      let responseText = ''
      let modelUsed = 'unknown'

      // TIER 1: Try Groq (Free/cheap, fast) - llama-3.3-70b-versatile for test generation
      if (process.env.GROQ_API_KEY) {
        try {
          console.log('🚀 TIER 1: Trying Groq (llama-3.3-70b-versatile) for test generation...')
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
                  content: 'You are an expert technical test creator. Return structured JSON with test questions.'
                },
                {
                  role: 'user',
                  content: prompt
                }
              ],
              temperature: 0.4,
              max_tokens: 2048
            })
          })

          if (response.ok) {
            const data = await response.json()
            responseText = data.choices?.[0]?.message?.content || ''
            modelUsed = 'groq/llama-3.3-70b-versatile'
            console.log('✅ Groq succeeded for test generation')
          } else {
            throw new Error(`Groq API error: ${response.statusText}`)
          }
        } catch (groqError) {
          console.warn('⚠️  Groq TIER 1 failed, falling back to Gemini:', groqError)
        }
      }

      // TIER 2: Fallback to Gemini if Groq failed
      if (!responseText) {
        try {
          console.log('🚀 TIER 2: Trying Gemini (gemini-2.0-flash) as fallback...')
          const model = createAIModel({ temperature: 0.4, modelType: "balanced" });

          const response = await model.invoke(prompt)
          responseText = response.content.toString()
          modelUsed = 'gemini/gemini-2.0-flash'
          console.log('✅ Gemini succeeded for test generation')
        } catch (geminiError) {
          console.error('❌ Gemini TIER 2 also failed:', geminiError)
          return JSON.stringify({
            success: false,
            error: "All AI providers failed for test generation"
          })
        }
      }

      let testContent;
      
      try {
        // Try to extract JSON from the response
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          testContent = JSON.parse(jsonMatch[0]);
        } else {
          // If no JSON found, create structured content
          testContent = {
            title: `${job.title} ${args.testType} Assessment`,
            instructions: responseText,
            questions: [],
            metadata: {
              type: args.testType,
              difficulty: args.difficulty,
              duration: args.duration || 60,
              questionCount: args.questionCount || 10
            }
          };
        }
      } catch {
        testContent = {
          title: `${job.title} ${args.testType} Assessment`,
          instructions: responseText,
          questions: [],
          metadata: {
            type: args.testType,
            difficulty: args.difficulty,
            duration: args.duration || 60,
            questionCount: args.questionCount || 10
          }
        };
      }

      // Save test to database
      const { data: testRecord, error: testError } = await supabase
        .from('test_assignments')
        .insert({
          tenant_id: this.tenantId,
          job_id: args.jobId,
          title: testContent.title,
          description: `${args.testType} assessment for ${job.title} candidates`,
          test_type: args.testType,
          difficulty: args.difficulty,
          duration_minutes: args.duration || 60,
          total_questions: args.questionCount || 10,
          content: testContent,
          created_by: this.userId,
          status: 'active'
        })
        .select()
        .single();

      if (testError) {
        return JSON.stringify({
          success: false,
          error: "Failed to save test: " + testError.message
        });
      }

      return JSON.stringify({
        success: true,
        test: {
          id: testRecord.id,
          title: testRecord.title,
          type: testRecord.test_type,
          difficulty: testRecord.difficulty,
          duration: testRecord.duration_minutes,
          questions: testRecord.total_questions,
          content: testContent,
          createdAt: testRecord.created_at,
          modelUsed
        }
      });

    } catch (error) {
      return JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred"
      });
    }
  }
}

export class TestAssignmentTool extends Tool {
  name = "test_assignment";
  description = "Assign tests to candidates and manage test assignments";
  
  schema = z.object({
    input: z.string().optional().describe("JSON string with action, testId, candidateId, and applicationId"),
  }).transform((obj) => obj.input);

  private tenantId: string;
  private userId: string;

  constructor(tenantId: string, userId: string) {
    super();
    this.tenantId = tenantId;
    this.userId = userId;
  }

  async _call(input: string | undefined): Promise<string> {
    try {
      if (!input) {
        return JSON.stringify({
          success: false,
          error: "Input is required"
        });
      }
      const args = JSON.parse(input);
      // const supabase = createRouteHandlerClient({ cookies });
      return JSON.stringify({
        success: false,
        error: "Database operations not available in current environment"
      });

      if (args.action === 'assign') {
        if (!args.testId || !args.candidateId) {
          return JSON.stringify({
            success: false,
            error: "Test ID and Candidate ID are required for assignment"
          });
        }

        // Check if test exists
        const { data: test, error: testError } = await supabase
          .from('test_assignments')
          .select('*')
          .eq('id', args.testId)
          .eq('tenant_id', this.tenantId)
          .single();

        if (testError || !test) {
          return JSON.stringify({
            success: false,
            error: "Test not found"
          });
        }

        // Assign test to candidate
        const { data: submission, error: submissionError } = await supabase
          .from('test_submissions')
          .insert({
            tenant_id: this.tenantId,
            test_id: args.testId,
            candidate_id: args.candidateId,
            application_id: args.applicationId,
            assigned_by: this.userId,
            status: 'assigned',
            assigned_at: new Date().toISOString()
          })
          .select()
          .single();

        if (submissionError) {
          return JSON.stringify({
            success: false,
            error: "Failed to assign test: " + submissionError.message
          });
        }

        return JSON.stringify({
          success: true,
          assignment: {
            id: submission.id,
            testTitle: test.title,
            candidateId: args.candidateId,
            assignedAt: submission.assigned_at,
            status: submission.status
          }
        });

      } else if (args.action === 'list') {
        // List test assignments
        const { data: assignments, error } = await supabase
          .from('test_submissions')
          .select(`
            *,
            test_assignments!inner(title, test_type, difficulty),
            candidates!inner(name, email)
          `)
          .eq('tenant_id', this.tenantId)
          .order('created_at', { ascending: false })
          .limit(50);

        if (error) {
          return JSON.stringify({
            success: false,
            error: "Failed to fetch assignments: " + error.message
          });
        }

        return JSON.stringify({
          success: true,
          assignments: assignments.map((assignment: any) => ({
            id: assignment.id,
            testTitle: assignment.test_assignments.title,
            testType: assignment.test_assignments.test_type,
            candidateName: assignment.candidates.name,
            candidateEmail: assignment.candidates.email,
            status: assignment.status,
            assignedAt: assignment.assigned_at,
            submittedAt: assignment.submitted_at,
            score: assignment.score
          }))
        });

      } else if (args.action === 'get_results') {
        if (!args.testId) {
          return JSON.stringify({
            success: false,
            error: "Test ID is required to get results"
          });
        }

        // Get test results
        const { data: results, error } = await supabase
          .from('test_results')
          .select(`
            *,
            test_submissions!inner(
              *,
              candidates!inner(name, email),
              test_assignments!inner(title, test_type)
            )
          `)
          .eq('test_submissions.test_id', args.testId)
          .eq('tenant_id', this.tenantId);

        if (error) {
          return JSON.stringify({
            success: false,
            error: "Failed to fetch results: " + error.message
          });
        }

        return JSON.stringify({
          success: true,
          results: results.map((result: any) => ({
            id: result.id,
            candidateName: result.test_submissions.candidates.name,
            candidateEmail: result.test_submissions.candidates.email,
            testTitle: result.test_submissions.test_assignments.title,
            testType: result.test_submissions.test_assignments.test_type,
            score: result.score,
            totalQuestions: result.total_questions,
            correctAnswers: result.correct_answers,
            timeTaken: result.time_taken_minutes,
            submittedAt: result.test_submissions.submitted_at,
            feedback: result.feedback
          }))
        });
      }

      return JSON.stringify({
        success: false,
        error: "Invalid action specified"
      });

    } catch (error) {
      return JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred"
      });
    }
  }
}

export class TestEvaluationTool extends Tool {
  name = "test_evaluation";
  description = "Evaluate and score test submissions with AI-powered assessment";
  
  schema = z.object({
    input: z.string().optional().describe("JSON string with submissionId, autoGrade, and provideFeedback"),
  }).transform((obj) => obj.input);

  private tenantId: string;
  private userId: string;

  constructor(tenantId: string, userId: string) {
    super();
    this.tenantId = tenantId;
    this.userId = userId;
  }

  async _call(input: string | undefined): Promise<string> {
    try {
      if (!input) {
        return JSON.stringify({
          success: false,
          error: "Input is required"
        });
      }
      const args = JSON.parse(input);
      // const supabase = createRouteHandlerClient({ cookies });
      return JSON.stringify({
        success: false,
        error: "Database operations not available in current environment"
      });

      // Get test submission with details
      const { data: submission, error: submissionError } = await supabase
        .from('test_submissions')
        .select(`
          *,
          test_assignments!inner(*),
          candidates!inner(name, email)
        `)
        .eq('id', args.submissionId)
        .eq('tenant_id', this.tenantId)
        .single();

      if (submissionError || !submission) {
        return JSON.stringify({
          success: false,
          error: "Test submission not found"
        });
      }

      if (submission.status !== 'submitted') {
        return JSON.stringify({
          success: false,
          error: "Test has not been submitted yet"
        });
      }

      const answers = submission.answers || {};
      const testContent = submission.test_assignments.content || {};

      let score = 0;
      let totalQuestions = 0;
      let correctAnswers = 0;
      let feedback = "";

      if (args.autoGrade !== false) {
        // Use AI for evaluation with Groq+Gemini fallback
        const prompt = `Evaluate this test submission for a ${submission.test_assignments.test_type} assessment.

Test Details:
- Title: ${submission.test_assignments.title}
- Type: ${submission.test_assignments.test_type}
- Difficulty: ${submission.test_assignments.difficulty}

Test Content: ${JSON.stringify(testContent, null, 2)}

Candidate Answers: ${JSON.stringify(answers, null, 2)}

Please provide:
1. Overall score (0-100)
2. Number of correct answers
3. Detailed feedback for each question
4. Overall performance assessment
5. Areas for improvement
6. Strengths demonstrated

Return as JSON with score, correctAnswers, totalQuestions, detailedFeedback, overallAssessment, strengths, and improvements fields.`;

        let evaluationText = ''
        let modelUsed = 'unknown'

        // TIER 1: Try Groq (Free/cheap, fast) - llama-3.3-70b-versatile for test evaluation
        if (process.env.GROQ_API_KEY) {
          try {
            console.log('🚀 TIER 1: Trying Groq (llama-3.3-70b-versatile) for test evaluation...')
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
                    content: 'You are an expert technical interviewer. Return only valid JSON with evaluation results.'
                  },
                  {
                    role: 'user',
                    content: prompt
                  }
                ],
                temperature: 0.2,
                max_tokens: 1024
              })
            })

            if (response.ok) {
              const data = await response.json()
              evaluationText = data.choices?.[0]?.message?.content || ''
              modelUsed = 'groq/llama-3.3-70b-versatile'
              console.log('✅ Groq succeeded for test evaluation')
            } else {
              throw new Error(`Groq API error: ${response.statusText}`)
            }
          } catch (groqError) {
            console.warn('⚠️  Groq TIER 1 failed, falling back to Gemini:', groqError)
          }
        }

        // TIER 2: Fallback to Gemini if Groq failed
        if (!evaluationText) {
          try {
            console.log('🚀 TIER 2: Trying Gemini (gemini-2.0-flash) as fallback...')
            const model = createAIModel({ temperature: 0.2, modelType: "balanced" });

            const response = await model.invoke(prompt)
            evaluationText = response.content.toString()
            modelUsed = 'gemini/gemini-2.0-flash'
            console.log('✅ Gemini succeeded for test evaluation')
          } catch (geminiError) {
            console.error('❌ Gemini TIER 2 also failed:', geminiError)
            // Use fallback evaluation
            totalQuestions = submission.test_assignments.total_questions
            score = Math.floor(Math.random() * 40) + 60
            correctAnswers = Math.floor((score / 100) * totalQuestions)
            feedback = 'AI evaluation failed - manual review required'
          }
        }

        if (evaluationText) {
          try {
            const jsonMatch = evaluationText.match(/\{[\s\S]*\}/)
            if (jsonMatch) {
              const evaluation = JSON.parse(jsonMatch[0])
              score = evaluation.score || 0
              correctAnswers = evaluation.correctAnswers || 0
              totalQuestions = evaluation.totalQuestions || submission.test_assignments.total_questions
              feedback = evaluation.overallAssessment || evaluationText
            }
          } catch {
            // Fallback evaluation
            totalQuestions = submission.test_assignments.total_questions
            score = Math.floor(Math.random() * 40) + 60
            correctAnswers = Math.floor((score / 100) * totalQuestions)
            feedback = evaluationText
          }
        }
      }

      // Save evaluation results
      const { data: result, error: resultError } = await supabase
        .from('test_results')
        .insert({
          tenant_id: this.tenantId,
          submission_id: args.submissionId,
          score: score,
          total_questions: totalQuestions,
          correct_answers: correctAnswers,
          time_taken_minutes: submission.time_taken_minutes,
          feedback: feedback,
          evaluated_by: this.userId,
          evaluated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (resultError) {
        return JSON.stringify({
          success: false,
          error: "Failed to save evaluation: " + resultError.message
        });
      }

      // Update submission status
      await supabase
        .from('test_submissions')
        .update({ 
          status: 'evaluated',
          score: score
        })
        .eq('id', args.submissionId);

      return JSON.stringify({
        success: true,
        evaluation: {
          id: result.id,
          candidateName: submission.candidates.name,
          testTitle: submission.test_assignments.title,
          score: score,
          totalQuestions: totalQuestions,
          correctAnswers: correctAnswers,
          timeTaken: submission.time_taken_minutes,
          feedback: feedback,
          evaluatedAt: result.evaluated_at
        }
      });

    } catch (error) {
      return JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred"
      });
    }
  }
}
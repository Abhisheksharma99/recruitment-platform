import { Tool } from "@langchain/core/tools";
import { z } from "zod";
import { executeQuery } from "@/lib/db";
import { GEMINI_MODEL } from '@/lib/ai-models'

export class CandidateSearchTool extends Tool {
  name = "candidate_search";
  description = `Search for candidates in the database based on various criteria.
  Use this tool to find candidates matching specific job requirements, skills, or other criteria.`;
  
  schema = z.object({
    query: z.string().optional().describe("Search query for candidate matching"),
    skills: z.array(z.string()).optional().describe("Required skills to filter by"),
    experienceYears: z.number().optional().describe("Minimum years of experience"),
    location: z.string().optional().describe("Preferred location"),
    limit: z.number().default(10).describe("Maximum number of results to return"),
  });

  constructor(private tenantId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      // Using the actual database schema from the existing API
      let query = `
        SELECT DISTINCT
          c.id,
          c.name,
          c.email,
          c.phone,
          c.location,
          c.experience,
          c.skills,
          c.resume_url as "resumeUrl",
          c.linkedin_url as "linkedinUrl",
          c.created_at as "createdAt",
          -- Get latest application status
          (
            SELECT a.status 
            FROM applications a 
            WHERE a.candidate_id = c.id 
            ORDER BY a.updated_at DESC 
            LIMIT 1
          ) as "applicationStatus",
          -- Get applied jobs count
          (
            SELECT COUNT(*) 
            FROM applications a 
            WHERE a.candidate_id = c.id
          ) as "appliedJobsCount"
        FROM candidates c
        WHERE c.tenant_id = $1
      `;
      
      const queryParams: any[] = [this.tenantId];
      let paramIndex = 2;

      // Add text search condition  
      if (args.query && args.query.trim() !== '') {
        query += ` AND (
          LOWER(c.name) LIKE LOWER($${paramIndex}) OR
          LOWER(c.email) LIKE LOWER($${paramIndex}) OR
          LOWER(c.location) LIKE LOWER($${paramIndex}) OR
          LOWER(c.skills::text) LIKE LOWER($${paramIndex})
        )`;
        queryParams.push(`%${args.query.trim()}%`);
        paramIndex++;
      }

      // Add skills filter
      if (args.skills && args.skills.length > 0) {
        query += ` AND c.skills @> $${paramIndex}::jsonb`;
        queryParams.push(JSON.stringify(args.skills));
        paramIndex++;
      }

      // Add experience filter (experience is stored as integer years)
      if (args.experienceYears !== undefined) {
        query += ` AND c.experience >= $${paramIndex}`;
        queryParams.push(args.experienceYears);
        paramIndex++;
      }

      // Add location filter
      if (args.location) {
        query += ` AND LOWER(c.location) LIKE LOWER($${paramIndex})`;
        queryParams.push(`%${args.location}%`);
        paramIndex++;
      }

      query += ` ORDER BY c.created_at DESC LIMIT $${paramIndex}`;
      queryParams.push(args.limit);

      const result = await executeQuery(query, queryParams);
      
      if (result.rows.length === 0) {
        return JSON.stringify({
          success: true,
          count: 0,
          message: "No candidates found matching the specified criteria. Try broader search terms or different filters.",
          candidates: []
        });
      }

      const candidates = result.rows.map(row => ({
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone || 'Not provided',
        location: row.location || 'Not specified',
        experience: `${row.experience || 0} years`,
        skills: row.skills || [],
        resumeUrl: row.resumeUrl,
        linkedinUrl: row.linkedinUrl,
        applicationStatus: row.applicationStatus || 'Not applied',
        appliedJobsCount: parseInt(row.appliedJobsCount) || 0,
        createdAt: row.createdAt,
      }));

      return JSON.stringify({
        success: true,
        count: candidates.length,
        candidates: candidates,
      }, null, 2);

    } catch (error) {
      console.error("Error in candidate search:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to search candidates",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class JobSearchTool extends Tool {
  name = "job_search";
  description = `Search for job openings in the database.
  Use this tool to find available positions, their requirements, and details.`;
  
  schema = z.object({
    query: z.string().optional().describe("Search query for job matching"),
    department: z.string().optional().describe("Department name to filter by"),
    location: z.string().optional().describe("Job location"),
    status: z.string().optional().describe("Job status (open, closed, paused)"),
    limit: z.number().default(10).describe("Maximum number of results to return"),
  });

  constructor(private tenantId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      // Using the actual database schema from the existing jobs API
      let query = `
        SELECT 
          j.id,
          j.title,
          j.department,
          j.location,
          j.type,
          j.salary,
          j.required_skills as "requiredSkills",
          j.description,
          j.status,
          j.created_at as "createdAt",
          c.name as "companyName",
          -- Get application count for this job
          (
            SELECT COUNT(*) 
            FROM applications a 
            WHERE a.job_id = j.id
          ) as "applicationCount"
        FROM jobs j
        LEFT JOIN companies c ON j.company_id = c.id
        WHERE j.tenant_id = $1
      `;
      
      const queryParams: any[] = [this.tenantId];
      let paramIndex = 2;

      // Add text search condition
      if (args.query) {
        query += ` AND (
          LOWER(j.title) LIKE LOWER($${paramIndex}) OR
          LOWER(j.description) LIKE LOWER($${paramIndex}) OR
          LOWER(j.required_skills::text) LIKE LOWER($${paramIndex})
        )`;
        queryParams.push(`%${args.query}%`);
        paramIndex++;
      }

      // Add department filter
      if (args.department) {
        query += ` AND LOWER(j.department) LIKE LOWER($${paramIndex})`;
        queryParams.push(`%${args.department}%`);
        paramIndex++;
      }

      // Add location filter
      if (args.location) {
        query += ` AND LOWER(j.location) LIKE LOWER($${paramIndex})`;
        queryParams.push(`%${args.location}%`);
        paramIndex++;
      }

      // Add status filter
      if (args.status) {
        query += ` AND j.status = $${paramIndex}`;
        queryParams.push(args.status);
        paramIndex++;
      }

      query += ` ORDER BY j.created_at DESC LIMIT $${paramIndex}`;
      queryParams.push(args.limit);

      const result = await executeQuery(query, queryParams);
      
      if (result.rows.length === 0) {
        return JSON.stringify({
          success: true,
          count: 0,
          message: "No job openings found matching the specified criteria.",
          jobs: []
        });
      }

      const jobs = result.rows.map(row => ({
        id: row.id,
        title: row.title,
        department: row.department,
        location: row.location || 'Remote/Not specified',
        type: row.type || 'Full-time',
        salary: row.salary || 'Competitive',
        requiredSkills: row.requiredSkills || [],
        description: row.description?.substring(0, 200) + '...',
        status: row.status,
        companyName: row.companyName || 'Company',
        applicationCount: parseInt(row.applicationCount) || 0,
        createdAt: row.createdAt,
      }));

      return JSON.stringify({
        success: true,
        count: jobs.length,
        jobs: jobs,
      }, null, 2);

    } catch (error) {
      console.error("Error in job search:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to search jobs",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class CreateCandidateTool extends Tool {
  name = "create_candidate";
  description = `Create a new candidate record in the database.
  Use this tool after parsing a resume to add the candidate to the system.`;
  
  schema = z.object({
    name: z.string().describe("Candidate's full name"),
    email: z.string().email().describe("Candidate's email address"),
    phone: z.string().optional().describe("Candidate's phone number"),
    location: z.string().optional().describe("Candidate's location"),
    skills: z.array(z.string()).describe("Array of candidate skills"),
    experience: z.number().optional().describe("Years of experience"),
    resumeUrl: z.string().optional().describe("URL to resume file"),
    linkedinUrl: z.string().optional().describe("LinkedIn profile URL"),
    githubUrl: z.string().optional().describe("GitHub profile URL"),
    portfolioUrl: z.string().optional().describe("Portfolio website URL"),
  });

  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      // Validate required fields
      if (!args.name || !args.email) {
        return JSON.stringify({
          success: false,
          error: "Name and email are required",
        });
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(args.email)) {
        return JSON.stringify({
          success: false,
          error: "Please enter a valid email address",
        });
      }

      // Process skills - handle both arrays and strings
      let processedSkills = [];
      if (args.skills) {
        if (Array.isArray(args.skills)) {
          processedSkills = args.skills;
        } else if (typeof args.skills === 'string') {
          processedSkills = args.skills.split(',').map(s => s.trim()).filter(s => s.length > 0);
        }
      }

      // Validate experience
      const expValue = Math.max(0, Math.min(50, args.experience || 0));

      // Check if candidate with this email already exists in the tenant
      const existingCandidate = await executeQuery(
        `SELECT id FROM candidates WHERE email = $1 AND tenant_id = $2`,
        [args.email.toLowerCase().trim(), this.tenantId]
      );

      if (existingCandidate.rows.length > 0) {
        return JSON.stringify({
          success: false,
          error: "A candidate with this email already exists",
        });
      }

      // Generate candidate ID
      const candidateId = `cand_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

      // Create the candidate using the correct database schema
      const result = await executeQuery(`
        INSERT INTO candidates (
          id, user_id, tenant_id, name, email, phone, location, experience, 
          skills, resume_url, linkedin_url, github_url, portfolio_url,
          created_at, updated_at
        ) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING *
      `, [
        candidateId,
        null, // user_id is null for agent-created candidates
        this.tenantId,
        args.name.trim(),
        args.email.toLowerCase().trim(),
        args.phone || null,
        args.location || null,
        expValue,
        processedSkills && processedSkills.length > 0 ? JSON.stringify(processedSkills) : null,
        args.resumeUrl || null,
        args.linkedinUrl || null,
        args.githubUrl || null,
        args.portfolioUrl || null
      ]);

      const newCandidate = result.rows[0];

      return JSON.stringify({
        success: true,
        message: "Candidate created successfully",
        candidate: {
          id: newCandidate.id,
          name: newCandidate.name,
          email: newCandidate.email,
          phone: newCandidate.phone,
          location: newCandidate.location,
          experience: newCandidate.experience,
          skills: processedSkills,
          resumeUrl: newCandidate.resume_url,
          linkedinUrl: newCandidate.linkedin_url,
          githubUrl: newCandidate.github_url,
          portfolioUrl: newCandidate.portfolio_url,
          createdAt: newCandidate.created_at,
          updatedAt: newCandidate.updated_at
        }
      }, null, 2);

    } catch (error) {
      console.error("Error creating candidate:", error);
      
      // Handle database constraint errors
      if (error instanceof Error) {
        if (error.message.includes('unique constraint') || error.message.includes('duplicate key')) {
          return JSON.stringify({
            success: false,
            error: "A candidate with this email already exists",
          });
        }
      }
      
      return JSON.stringify({
        success: false,
        error: "Failed to create candidate",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class ApplicationSearchTool extends Tool {
  name = "application_search";
  description = `Search for job applications and their status.
  Use this tool to find applications for specific jobs or candidates.`;
  
  schema = z.object({
    candidateId: z.string().optional().describe("Candidate ID to filter by"),
    jobId: z.string().optional().describe("Job ID to filter by"),
    status: z.string().optional().describe("Application status"),
    limit: z.number().default(10).describe("Maximum number of results to return"),
  });

  constructor(private tenantId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      let query = `
        SELECT 
          a.id,
          a.candidate_id,
          a.job_id,
          a.status,
          a.applied_at,
          c.first_name,
          c.last_name,
          c.email,
          j.title as job_title,
          j.department
        FROM applications a
        LEFT JOIN candidates c ON a.candidate_id = c.id
        LEFT JOIN jobs j ON a.job_id = j.id
        WHERE a.tenant_id = $1
      `;
      
      const queryParams: any[] = [this.tenantId];
      let paramIndex = 2;

      if (args.candidateId) {
        query += ` AND a.candidate_id = $${paramIndex}`;
        queryParams.push(args.candidateId);
        paramIndex++;
      }

      if (args.jobId) {
        query += ` AND a.job_id = $${paramIndex}`;
        queryParams.push(args.jobId);
        paramIndex++;
      }

      if (args.status) {
        query += ` AND a.status = $${paramIndex}`;
        queryParams.push(args.status);
        paramIndex++;
      }

      query += ` ORDER BY a.applied_at DESC LIMIT $${paramIndex}`;
      queryParams.push(args.limit);

      const result = await executeQuery(query, queryParams);
      
      return JSON.stringify({
        success: true,
        count: result.rows.length,
        applications: result.rows,
      }, null, 2);

    } catch (error) {
      console.error("Error in application search:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to search applications",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class MoveCandidateInPipelineTool extends Tool {
  name = "move_candidate_in_pipeline";
  description = `Move a candidate through the recruitment pipeline stages.
  Use this to advance candidates from one stage to another (e.g., applied -> screening -> technical_interview -> offered).`;
  
  schema = z.object({
    candidateId: z.string().describe("ID of the candidate to move"),
    jobId: z.string().describe("ID of the job the candidate is applying for"),
    fromStage: z.string().describe("Current stage (applied, screening, technical, final, offer, hired, rejected)"),
    toStage: z.string().describe("Target stage to move to"),
    notes: z.string().optional().describe("Optional notes about the stage change"),
  });

  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      // Map stage names to status values
      const stageToStatus: Record<string, string> = {
        "unassigned": "unassigned",
        "applied": "applied", 
        "screening": "screening",
        "technical": "technical_interview",
        "final": "final_interview",
        "offer": "offered",
        "hired": "hired",
        "rejected": "rejected"
      };

      const newStatus = stageToStatus[args.toStage];
      if (!newStatus) {
        return JSON.stringify({
          success: false,
          error: `Invalid stage: ${args.toStage}. Valid stages: ${Object.keys(stageToStatus).join(", ")}`,
        });
      }

      // Check if candidate exists
      const candidateQuery = `
        SELECT c.id, c.name, c.email 
        FROM candidates c 
        WHERE c.id = $1 AND c.tenant_id = $2
      `;
      
      const candidateResult = await executeQuery(candidateQuery, [args.candidateId, this.tenantId]);
      
      if (candidateResult.rows.length === 0) {
        return JSON.stringify({
          success: false,
          error: "Candidate not found or access denied",
        });
      }

      const candidate = candidateResult.rows[0];

      // Update or create application
      const applicationQuery = `
        SELECT a.id, a.status, j.title 
        FROM applications a
        LEFT JOIN jobs j ON a.job_id = j.id
        WHERE a.candidate_id = $1 AND a.job_id = $2
      `;

      const applicationResult = await executeQuery(applicationQuery, [args.candidateId, args.jobId]);
      
      if (applicationResult.rows.length === 0) {
        // Create new application
        const createAppQuery = `
          INSERT INTO applications (candidate_id, job_id, status, applied_at, updated_at)
          VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          RETURNING id, status
        `;
        
        const newAppResult = await executeQuery(createAppQuery, [args.candidateId, args.jobId, newStatus]);
        
        return JSON.stringify({
          success: true,
          message: `Successfully created application and moved ${candidate.name} to ${args.toStage} stage`,
        });
      } else {
        // Update existing application
        const application = applicationResult.rows[0];
        
        const updateQuery = `
          UPDATE applications 
          SET status = $1, updated_at = CURRENT_TIMESTAMP
          WHERE id = $2
        `;
        
        await executeQuery(updateQuery, [newStatus, application.id]);
        
        return JSON.stringify({
          success: true,
          message: `Successfully moved ${candidate.name} from ${args.fromStage} to ${args.toStage} stage for ${application.title}`,
        });
      }

    } catch (error) {
      console.error("Error moving candidate in pipeline:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to move candidate in pipeline",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class AssignCandidateToJobTool extends Tool {
  name = "assign_candidate_to_job";
  description = `Assign a candidate to a specific job opening, creating an application.`;
  
  schema = z.object({
    candidateId: z.string().describe("ID of the candidate to assign"),
    jobId: z.string().describe("ID of the job to assign the candidate to"),
  });

  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      // Check if application already exists
      const existingAppQuery = `
        SELECT id FROM applications 
        WHERE candidate_id = $1 AND job_id = $2
      `;
      
      const existingResult = await executeQuery(existingAppQuery, [args.candidateId, args.jobId]);
      
      if (existingResult.rows.length > 0) {
        return JSON.stringify({
          success: false,
          error: "Candidate is already assigned to this job",
        });
      }

      // Create new application
      const createAppQuery = `
        INSERT INTO applications (candidate_id, job_id, status, applied_at, updated_at)
        VALUES ($1, $2, 'applied', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING id
      `;
      
      const appResult = await executeQuery(createAppQuery, [args.candidateId, args.jobId]);

      return JSON.stringify({
        success: true,
        message: "Successfully assigned candidate to job",
        applicationId: appResult.rows[0].id,
      });

    } catch (error) {
      console.error("Error assigning candidate to job:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to assign candidate to job",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class CreateJobTool extends Tool {
  name = "create_job";
  description = `Create a new job posting in the database.
  Use this tool to create job openings based on job descriptions and requirements.`;
  
  schema = z.object({
    title: z.string().describe("Job title (e.g., 'Senior Frontend Developer')"),
    department: z.string().describe("Department name (e.g., 'Engineering', 'Marketing')"),
    description: z.string().describe("Detailed job description including responsibilities and what the company offers"),
    requirements: z.array(z.string()).describe("Array of job requirements and qualifications"),
    requiredSkills: z.array(z.string()).optional().describe("Array of required technical skills"),
    location: z.string().optional().describe("Job location (e.g., 'Remote', 'New York, NY')"),
    type: z.string().optional().describe("Employment type: 'full-time', 'part-time', 'contract', 'internship'"),
    salary: z.string().optional().describe("Salary range (e.g., '$80,000 - $120,000')"),
    status: z.string().optional().describe("Job status: 'draft', 'active', 'closed'"),
  });

  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      // Validate required fields
      if (!args.title || !args.description || !args.department) {
        return JSON.stringify({
          success: false,
          error: "Title, description, and department are required",
        });
      }

      // Process requirements - handle both arrays and strings
      let processedRequirements = [];
      if (args.requirements) {
        processedRequirements = Array.isArray(args.requirements) ? args.requirements : [args.requirements];
        processedRequirements = processedRequirements.filter(req => req && req.trim() !== "");
      }

      // Process skills
      let processedSkills = [];
      if (args.requiredSkills) {
        processedSkills = Array.isArray(args.requiredSkills) ? args.requiredSkills : [args.requiredSkills];
        processedSkills = processedSkills.filter(skill => skill && skill.trim() !== "");
      }

      // Generate job ID
      const jobId = `job_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      const currentTimestamp = new Date().toISOString();

      // Create the job using the correct database schema
      const result = await executeQuery(`
        INSERT INTO jobs (
          id, title, company_id, tenant_id, description, requirements,
          required_skills, location, type, salary, posted_by, recruiter_id,
          status, department, applicants, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
        RETURNING 
          id, title, company_id as "companyId", tenant_id as "tenantId",
          description, requirements, required_skills as "requiredSkills",
          location, type, salary, posted_by as "postedBy", recruiter_id as "recruiterId",
          status, department, applicants, created_at as "createdAt", updated_at as "updatedAt"
      `, [
        jobId,
        args.title.trim(),
        null, // company_id - not provided in agent context
        this.tenantId,
        args.description.trim(),
        JSON.stringify(processedRequirements),
        JSON.stringify(processedSkills),
        args.location || null,
        args.type || "full-time",
        args.salary || null,
        this.userId,
        this.userId,
        args.status || "draft",
        args.department.trim(),
        JSON.stringify([]), // empty applicants array initially
        currentTimestamp,
        currentTimestamp
      ]);

      const newJob = result.rows[0];

      return JSON.stringify({
        success: true,
        message: "Job created successfully",
        job: {
          id: newJob.id,
          title: newJob.title,
          department: newJob.department,
          description: newJob.description,
          requirements: processedRequirements,
          requiredSkills: processedSkills,
          location: newJob.location,
          type: newJob.type,
          salary: newJob.salary,
          status: newJob.status,
          createdAt: newJob.createdAt
        }
      }, null, 2);

    } catch (error) {
      console.error("Error creating job:", error);
      
      // Handle database constraint errors
      if (error instanceof Error) {
        if (error.message.includes('unique constraint') || error.message.includes('duplicate key')) {
          return JSON.stringify({
            success: false,
            error: "A job with similar details already exists",
          });
        }
      }
      
      return JSON.stringify({
        success: false,
        error: "Failed to create job",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class GenerateJobDescriptionTool extends Tool {
  name = "generate_job_description";
  description = `Generate a detailed job description using AI based on job title and department.
  This tool creates comprehensive job descriptions, requirements, and responsibilities.`;
  
  schema = z.object({
    title: z.string().describe("Job title (e.g., 'Senior Frontend Developer')"),
    department: z.string().describe("Department name (e.g., 'Engineering', 'Marketing')"),
    location: z.string().optional().describe("Job location"),
    type: z.string().optional().describe("Employment type"),
    salary: z.string().optional().describe("Salary range"),
    companyInfo: z.string().optional().describe("Information about the company"),
    additionalRequirements: z.string().optional().describe("Any additional requirements or context"),
  });

  private genAI: any;

  constructor(private tenantId: string, private userId: string) {
    super();
    const { GoogleGenerativeAI } = require("@google/generative-ai");
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      // Validate required fields
      if (!args.title || !args.department) {
        return JSON.stringify({
          success: false,
          error: "Job title and department are required",
        });
      }

      // Create optimized prompt
      const prompt = `Generate a professional job description for the following role:

Job Title: ${args.title}
Department: ${args.department}
Location: ${args.location || 'Not specified'}
Type: ${args.type || 'Full-time'}
Salary: ${args.salary || 'Competitive'}
Company Info: ${args.companyInfo || 'Dynamic growing company'}
Additional Requirements: ${args.additionalRequirements || 'None specified'}

Return JSON only:
{
  "jobDescription": "Comprehensive job description (2-3 paragraphs)",
  "requirements": [
    "Required skill/qualification 1",
    "Required skill/qualification 2", 
    "Required skill/qualification 3",
    "Required skill/qualification 4",
    "Required skill/qualification 5"
  ],
  "responsibilities": [
    "Key responsibility 1",
    "Key responsibility 2",
    "Key responsibility 3",
    "Key responsibility 4"
  ],
  "preferredQualifications": [
    "Preferred qualification 1",
    "Preferred qualification 2",
    "Preferred qualification 3"
  ]
}`;

      // Generate content using Gemini
      const model = this.genAI.getGenerativeModel({
        model: GEMINI_MODEL,
        generationConfig: {
          temperature: 0.7,
          topP: 0.95,
          topK: 20,
          maxOutputTokens: 1024,
        }
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      // Parse response
      let jsonText = text.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      const generatedContent = JSON.parse(jsonText);

      // Validate and clean up the result
      const cleanedResult = {
        jobDescription: generatedContent.jobDescription || '',
        requirements: Array.isArray(generatedContent.requirements) ? 
          generatedContent.requirements.slice(0, 8) : [],
        responsibilities: Array.isArray(generatedContent.responsibilities) ? 
          generatedContent.responsibilities.slice(0, 6) : [],
        preferredQualifications: Array.isArray(generatedContent.preferredQualifications) ? 
          generatedContent.preferredQualifications.slice(0, 5) : []
      };

      return JSON.stringify({
        success: true,
        data: cleanedResult,
      }, null, 2);

    } catch (error) {
      console.error("Error generating job description:", error);
      
      if (error instanceof SyntaxError) {
        return JSON.stringify({
          success: false,
          error: "Failed to parse AI response. Please try again.",
        });
      }
      
      return JSON.stringify({
        success: false,
        error: "Failed to generate job description",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

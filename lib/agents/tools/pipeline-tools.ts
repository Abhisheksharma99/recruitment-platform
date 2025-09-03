import { Tool } from "@langchain/core/tools";
import { z } from "zod";
import { executeQuery } from "@/lib/db";

export class MoveCandidatePipelineTool extends Tool {
  name = "move_candidate_pipeline";
  description = `Move candidates through the recruitment pipeline stages. Stages: unassigned -> applied -> screening -> technical -> final -> offer -> hired`;
  
  schema = z.object({
    candidateId: z.string().describe("ID of the candidate to move"),
    jobId: z.string().describe("ID of the job application"),
    fromStage: z.string().describe("Current pipeline stage"),
    toStage: z.string().describe("Target pipeline stage"),
    notes: z.string().optional().describe("Notes about the stage change"),
  });

  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      const validStages = ['unassigned', 'applied', 'screening', 'technical', 'final', 'offer', 'hired', 'rejected'];
      
      if (!validStages.includes(args.fromStage.toLowerCase()) || !validStages.includes(args.toStage.toLowerCase())) {
        return JSON.stringify({
          success: false,
          error: `Invalid stage. Valid stages: ${validStages.join(', ')}`,
        });
      }

      // Check if application exists
      const appQuery = `
        SELECT a.id, a.status, c.first_name, c.last_name, j.title
        FROM applications a
        JOIN candidates c ON a.candidate_id = c.id
        JOIN jobs j ON a.job_id = j.id
        WHERE a.candidate_id = $1 AND a.job_id = $2 AND c.tenant_id = $3
      `;
      
      const appResult = await executeQuery(appQuery, [args.candidateId, args.jobId, this.tenantId]);
      
      if (appResult.rows.length === 0) {
        return JSON.stringify({
          success: false,
          error: "Application not found or candidate not assigned to this job",
        });
      }

      const application = appResult.rows[0];

      // Update application status
      const updateQuery = `
        UPDATE applications 
        SET status = $1, updated_at = CURRENT_TIMESTAMP, notes = $2
        WHERE candidate_id = $3 AND job_id = $4
        RETURNING *
      `;
      
      const updateResult = await executeQuery(updateQuery, [
        args.toStage.toLowerCase(),
        args.notes || `Moved from ${args.fromStage} to ${args.toStage}`,
        args.candidateId,
        args.jobId
      ]);

      // Log the pipeline movement
      const logQuery = `
        INSERT INTO pipeline_logs (application_id, candidate_id, job_id, from_stage, to_stage, moved_by, notes, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
      `;
      
      await executeQuery(logQuery, [
        application.id,
        args.candidateId,
        args.jobId,
        args.fromStage.toLowerCase(),
        args.toStage.toLowerCase(),
        this.userId,
        args.notes || `Moved from ${args.fromStage} to ${args.toStage}`
      ]);

      return JSON.stringify({
        success: true,
        message: `Successfully moved candidate from ${args.fromStage} to ${args.toStage}`,
        application: {
          candidateName: `${application.first_name} ${application.last_name}`,
          jobTitle: application.title,
          previousStage: args.fromStage,
          currentStage: args.toStage,
          notes: args.notes,
          updatedAt: new Date().toISOString()
        }
      }, null, 2);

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

export class PipelineAnalyticsTool extends Tool {
  name = "pipeline_analytics";
  description = `Get analytics and insights about the recruitment pipeline. Shows conversion rates, stage durations, and bottlenecks.`;
  
  schema = z.object({
    jobId: z.string().optional().describe("Filter by specific job ID"),
    timeframe: z.string().optional().describe("Time period: 'week', 'month', 'quarter'"),
    includeRejected: z.boolean().optional().describe("Include rejected candidates in analytics"),
  });

  constructor(private tenantId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      let whereClause = "WHERE c.tenant_id = $1";
      const queryParams: any[] = [this.tenantId];
      let paramIndex = 2;

      if (args.jobId) {
        whereClause += ` AND a.job_id = $${paramIndex}`;
        queryParams.push(args.jobId);
        paramIndex++;
      }

      // Time filter
      if (args.timeframe) {
        let dateFilter = "";
        switch (args.timeframe.toLowerCase()) {
          case 'week':
            dateFilter = "a.applied_at >= CURRENT_DATE - INTERVAL '7 days'";
            break;
          case 'month':
            dateFilter = "a.applied_at >= CURRENT_DATE - INTERVAL '1 month'";
            break;
          case 'quarter':
            dateFilter = "a.applied_at >= CURRENT_DATE - INTERVAL '3 months'";
            break;
        }
        if (dateFilter) {
          whereClause += ` AND ${dateFilter}`;
        }
      }

      if (!args.includeRejected) {
        whereClause += ` AND a.status != 'rejected'`;
      }

      // Pipeline stage distribution
      const stageQuery = `
        SELECT 
          a.status,
          COUNT(*) as count,
          ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 2) as percentage
        FROM applications a
        JOIN candidates c ON a.candidate_id = c.id
        ${whereClause}
        GROUP BY a.status
        ORDER BY 
          CASE a.status
            WHEN 'unassigned' THEN 1
            WHEN 'applied' THEN 2
            WHEN 'screening' THEN 3
            WHEN 'technical' THEN 4
            WHEN 'final' THEN 5
            WHEN 'offer' THEN 6
            WHEN 'hired' THEN 7
            WHEN 'rejected' THEN 8
            ELSE 9
          END
      `;

      const stageResult = await executeQuery(stageQuery, queryParams);

      // Conversion rates between stages
      const conversionQuery = `
        SELECT 
          COUNT(CASE WHEN a.status IN ('applied', 'screening', 'technical', 'final', 'offer', 'hired') THEN 1 END) as applied,
          COUNT(CASE WHEN a.status IN ('screening', 'technical', 'final', 'offer', 'hired') THEN 1 END) as screening,
          COUNT(CASE WHEN a.status IN ('technical', 'final', 'offer', 'hired') THEN 1 END) as technical,
          COUNT(CASE WHEN a.status IN ('final', 'offer', 'hired') THEN 1 END) as final_interview,
          COUNT(CASE WHEN a.status IN ('offer', 'hired') THEN 1 END) as offer,
          COUNT(CASE WHEN a.status = 'hired' THEN 1 END) as hired,
          COUNT(CASE WHEN a.status = 'rejected' THEN 1 END) as rejected
        FROM applications a
        JOIN candidates c ON a.candidate_id = c.id
        ${whereClause}
      `;

      const conversionResult = await executeQuery(conversionQuery, queryParams);
      const conv = conversionResult.rows[0];

      // Calculate conversion rates
      const conversionRates = {
        appliedToScreening: conv.applied > 0 ? Math.round((conv.screening / conv.applied) * 100) : 0,
        screeningToTechnical: conv.screening > 0 ? Math.round((conv.technical / conv.screening) * 100) : 0,
        technicalToFinal: conv.technical > 0 ? Math.round((conv.final_interview / conv.technical) * 100) : 0,
        finalToOffer: conv.final_interview > 0 ? Math.round((conv.offer / conv.final_interview) * 100) : 0,
        offerToHired: conv.offer > 0 ? Math.round((conv.hired / conv.offer) * 100) : 0,
        overallConversion: conv.applied > 0 ? Math.round((conv.hired / conv.applied) * 100) : 0
      };

      // Average time in each stage
      const timeQuery = `
        SELECT 
          pl.from_stage,
          pl.to_stage,
          AVG(EXTRACT(EPOCH FROM (pl.created_at - prev_log.created_at))/86400) as avg_days
        FROM pipeline_logs pl
        LEFT JOIN pipeline_logs prev_log ON pl.application_id = prev_log.application_id 
          AND prev_log.created_at < pl.created_at
        JOIN applications a ON pl.application_id = a.id
        JOIN candidates c ON a.candidate_id = c.id
        ${whereClause.replace('WHERE', 'WHERE')}
        GROUP BY pl.from_stage, pl.to_stage
        HAVING AVG(EXTRACT(EPOCH FROM (pl.created_at - prev_log.created_at))/86400) IS NOT NULL
        ORDER BY pl.from_stage, pl.to_stage
      `;

      const timeResult = await executeQuery(timeQuery, queryParams);

      // Top performing jobs (if not filtered by specific job)
      let topJobs = [];
      if (!args.jobId) {
        const jobQuery = `
          SELECT 
            j.title,
            j.id,
            COUNT(a.id) as total_applications,
            COUNT(CASE WHEN a.status = 'hired' THEN 1 END) as hired_count,
            ROUND(COUNT(CASE WHEN a.status = 'hired' THEN 1 END) * 100.0 / NULLIF(COUNT(a.id), 0), 2) as hire_rate
          FROM jobs j
          LEFT JOIN applications a ON j.id = a.job_id
          LEFT JOIN candidates c ON a.candidate_id = c.id
          WHERE j.tenant_id = $1
          GROUP BY j.id, j.title
          HAVING COUNT(a.id) > 0
          ORDER BY hire_rate DESC, total_applications DESC
          LIMIT 5
        `;

        const jobResult = await executeQuery(jobQuery, [this.tenantId]);
        topJobs = jobResult.rows;
      }

      return JSON.stringify({
        success: true,
        analytics: {
          stageDistribution: stageResult.rows,
          conversionRates: conversionRates,
          averageTimeInStages: timeResult.rows.map(row => ({
            transition: `${row.from_stage} → ${row.to_stage}`,
            avgDays: Math.round(parseFloat(row.avg_days) * 10) / 10
          })),
          topPerformingJobs: topJobs,
          summary: {
            totalApplications: parseInt(conv.applied) + parseInt(conv.rejected),
            activeApplications: parseInt(conv.applied),
            hiredCandidates: parseInt(conv.hired),
            rejectedCandidates: parseInt(conv.rejected),
            overallHireRate: conversionRates.overallConversion
          }
        }
      }, null, 2);

    } catch (error) {
      console.error("Error getting pipeline analytics:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to get pipeline analytics",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class ApplicationManagementTool extends Tool {
  name = "application_management";
  description = `Manage job applications - view, update status, add notes, or bulk operations.`;
  
  schema = z.object({
    action: z.enum(['list', 'update_status', 'add_notes', 'bulk_update']).describe("Action to perform"),
    jobId: z.string().optional().describe("Filter by job ID"),
    candidateId: z.string().optional().describe("Filter by candidate ID"),
    status: z.string().optional().describe("Filter by or update to status"),
    stage: z.string().optional().describe("Pipeline stage to filter or update"),
    notes: z.string().optional().describe("Notes to add to application"),
    applicationIds: z.array(z.string()).optional().describe("List of application IDs for bulk operations"),
    limit: z.number().default(20).describe("Maximum number of applications to return"),
  });

  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      switch (args.action) {
        case 'list':
          let listQuery = `
            SELECT 
              a.id, a.status, a.applied_at, a.updated_at, a.notes,
              c.first_name, c.last_name, c.email, c.phone,
              j.title as job_title, j.department,
              u.first_name as recruiter_first_name, u.last_name as recruiter_last_name
            FROM applications a
            JOIN candidates c ON a.candidate_id = c.id
            JOIN jobs j ON a.job_id = j.id
            LEFT JOIN users u ON j.recruiter_id = u.id
            WHERE c.tenant_id = $1
          `;

          const listParams: any[] = [this.tenantId];
          let paramIndex = 2;

          if (args.jobId) {
            listQuery += ` AND a.job_id = $${paramIndex}`;
            listParams.push(args.jobId);
            paramIndex++;
          }

          if (args.candidateId) {
            listQuery += ` AND a.candidate_id = $${paramIndex}`;
            listParams.push(args.candidateId);
            paramIndex++;
          }

          if (args.status) {
            listQuery += ` AND a.status = $${paramIndex}`;
            listParams.push(args.status.toLowerCase());
            paramIndex++;
          }

          listQuery += ` ORDER BY a.updated_at DESC LIMIT $${paramIndex}`;
          listParams.push(args.limit);

          const listResult = await executeQuery(listQuery, listParams);

          return JSON.stringify({
            success: true,
            applications: listResult.rows.map(row => ({
              id: row.id,
              candidateName: `${row.first_name} ${row.last_name}`,
              candidateEmail: row.email,
              candidatePhone: row.phone,
              jobTitle: row.job_title,
              department: row.department,
              status: row.status,
              appliedAt: row.applied_at,
              updatedAt: row.updated_at,
              notes: row.notes,
              recruiter: row.recruiter_first_name && row.recruiter_last_name ? 
                `${row.recruiter_first_name} ${row.recruiter_last_name}` : 'Unassigned'
            })),
            count: listResult.rows.length
          });

        case 'update_status':
          if (!args.candidateId || !args.jobId || !args.status) {
            return JSON.stringify({
              success: false,
              error: "Candidate ID, Job ID, and status are required for status update"
            });
          }

          const updateQuery = `
            UPDATE applications 
            SET status = $1, updated_at = CURRENT_TIMESTAMP, notes = COALESCE($2, notes)
            WHERE candidate_id = $3 AND job_id = $4
            RETURNING *
          `;

          const updateResult = await executeQuery(updateQuery, [
            args.status.toLowerCase(),
            args.notes,
            args.candidateId,
            args.jobId
          ]);

          if (updateResult.rows.length === 0) {
            return JSON.stringify({
              success: false,
              error: "Application not found"
            });
          }

          return JSON.stringify({
            success: true,
            message: `Application status updated to ${args.status}`,
            application: updateResult.rows[0]
          });

        case 'add_notes':
          if (!args.candidateId || !args.jobId || !args.notes) {
            return JSON.stringify({
              success: false,
              error: "Candidate ID, Job ID, and notes are required"
            });
          }

          const notesQuery = `
            UPDATE applications 
            SET notes = COALESCE(notes || E'\n\n' || $1, $1), updated_at = CURRENT_TIMESTAMP
            WHERE candidate_id = $2 AND job_id = $3
            RETURNING *
          `;

          const notesResult = await executeQuery(notesQuery, [
            `[${new Date().toISOString()}] ${args.notes}`,
            args.candidateId,
            args.jobId
          ]);

          if (notesResult.rows.length === 0) {
            return JSON.stringify({
              success: false,
              error: "Application not found"
            });
          }

          return JSON.stringify({
            success: true,
            message: "Notes added successfully",
            application: notesResult.rows[0]
          });

        case 'bulk_update':
          if (!args.applicationIds || args.applicationIds.length === 0 || !args.status) {
            return JSON.stringify({
              success: false,
              error: "Application IDs and status are required for bulk update"
            });
          }

          const placeholders = args.applicationIds.map((_, index) => `$${index + 2}`).join(',');
          const bulkQuery = `
            UPDATE applications 
            SET status = $1, updated_at = CURRENT_TIMESTAMP
            WHERE id IN (${placeholders})
            AND candidate_id IN (
              SELECT id FROM candidates WHERE tenant_id = $${args.applicationIds.length + 2}
            )
            RETURNING id, status
          `;

          const bulkParams = [args.status.toLowerCase(), ...args.applicationIds, this.tenantId];
          const bulkResult = await executeQuery(bulkQuery, bulkParams);

          return JSON.stringify({
            success: true,
            message: `Updated ${bulkResult.rows.length} applications to ${args.status}`,
            updatedApplications: bulkResult.rows
          });

        default:
          return JSON.stringify({
            success: false,
            error: "Invalid action specified"
          });
      }

    } catch (error) {
      console.error("Error in application management:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to manage applications",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}
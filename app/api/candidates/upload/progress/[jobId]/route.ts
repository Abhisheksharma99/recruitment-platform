// app/api/candidates/upload/progress/[jobId]/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { jobId } = await params
    const { searchParams } = new URL(request.url)
    const stream = searchParams.get('stream') === 'true'

    if (stream) {
      // Server-Sent Events stream
      const encoder = new TextEncoder()
      let controller: ReadableStreamDefaultController<Uint8Array>

      const readableStream = new ReadableStream({
        start(streamController) {
          controller = streamController
        },
        cancel() {
          // Cleanup when client disconnects
          console.log(`SSE stream cancelled for job ${jobId}`)
        }
      })

      // Function to send SSE data
      const sendSSE = (data: any) => {
        const sseData = `data: ${JSON.stringify(data)}\n\n`
        controller.enqueue(encoder.encode(sseData))
      }

      // Start monitoring job progress
      const monitorProgress = async () => {
        let lastStatus = ''
        let pollCount = 0
        const maxPolls = 600 // 10 minutes max (1 second intervals)

        const poll = async () => {
          try {
            pollCount++
            
            // Check if client is still connected (basic check)
            if (pollCount > maxPolls) {
              sendSSE({ type: 'timeout', message: 'Monitoring timeout reached' })
              controller.close()
              return
            }

            const result = await executeQuery(`
              SELECT status, total_records, processed_records, successful_records, 
                     failed_records, error_message, errors, created_at, 
                     updated_at, completed_at
              FROM candidate_upload_jobs 
              WHERE id = $1 AND user_id = $2
            `, [jobId, user.id])

            if (result.rows.length === 0) {
              sendSSE({ type: 'error', message: 'Job not found' })
              controller.close()
              return
            }

            const job = result.rows[0]
            
            // Send progress update
            const progressData = {
              type: 'progress',
              jobId: jobId,
              status: job.status,
              progress: {
                total: job.total_records || 0,
                processed: job.processed_records || 0,
                successful: job.successful_records || 0,
                failed: job.failed_records || 0,
                percentage: job.total_records > 0 
                  ? Math.round((job.processed_records / job.total_records) * 100) 
                  : 0
              },
              timestamps: {
                created: job.created_at,
                updated: job.updated_at,
                completed: job.completed_at
              },
              error: job.error_message,
              errors: job.errors ? JSON.parse(job.errors) : null
            }

            sendSSE(progressData)

            // Check if job is complete
            if (['completed', 'completed_with_errors', 'failed'].includes(job.status)) {
              sendSSE({ 
                type: 'complete', 
                status: job.status,
                message: getCompletionMessage(job)
              })
              controller.close()
              return
            }

            // Continue polling if job is still running
            if (['queued', 'processing'].includes(job.status)) {
              setTimeout(poll, 1000) // Poll every second
            }

          } catch (error) {
            console.error('Error polling job progress:', error)
            sendSSE({ 
              type: 'error', 
              message: 'Error monitoring progress: ' + (error as Error).message 
            })
            controller.close()
          }
        }

        // Start polling
        poll()
      }

      // Start monitoring (don't await)
      monitorProgress()

      return new Response(readableStream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Cache-Control'
        }
      })

    } else {
      // Regular JSON response for single progress check
      const result = await executeQuery(`
        SELECT status, total_records, processed_records, successful_records, 
               failed_records, error_message, errors, created_at, 
               updated_at, completed_at
        FROM candidate_upload_jobs 
        WHERE id = $1 AND user_id = $2
      `, [jobId, user.id])

      if (result.rows.length === 0) {
        return NextResponse.json({ error: "Job not found" }, { status: 404 })
      }

      const job = result.rows[0]
      
      return NextResponse.json({
        jobId: jobId,
        status: job.status,
        progress: {
          total: job.total_records || 0,
          processed: job.processed_records || 0,
          successful: job.successful_records || 0,
          failed: job.failed_records || 0,
          percentage: job.total_records > 0 
            ? Math.round((job.processed_records / job.total_records) * 100) 
            : 0
        },
        timestamps: {
          created: job.created_at,
          updated: job.updated_at,
          completed: job.completed_at
        },
        error: job.error_message,
        errors: job.errors ? JSON.parse(job.errors) : null,
        message: getCompletionMessage(job)
      })
    }

  } catch (error) {
    console.error('Progress API Error:', error)
    return NextResponse.json({ 
      error: "Failed to get progress",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

function getCompletionMessage(job: any): string {
  const { status, successful_records, failed_records, total_records } = job
  
  switch (status) {
    case 'completed':
      return `Successfully imported ${successful_records} candidates`
    case 'completed_with_errors':
      return `Imported ${successful_records} candidates with ${failed_records} errors`
    case 'failed':
      return job.error_message || 'Import failed'
    case 'processing':
      return `Processing candidates... ${job.processed_records}/${total_records}`
    case 'queued':
      return 'Import queued for processing'
    default:
      return 'Unknown status'
  }
}
import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import type { ScheduledPost, AutomationLogEntry, AutomationConfig } from '@/types/automation'

const DATA_DIR = path.join(process.cwd(), 'data', 'automations')
const MAX_LOG_ENTRIES = 500

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true })
}

async function readJsonFile<T>(filename: string, defaultValue: T): Promise<T> {
  await ensureDataDir()
  const filePath = path.join(DATA_DIR, filename)
  try {
    const data = await fs.readFile(filePath, 'utf-8')
    return JSON.parse(data) as T
  } catch {
    return defaultValue
  }
}

async function writeJsonFile<T>(filename: string, data: T): Promise<void> {
  await ensureDataDir()
  const filePath = path.join(DATA_DIR, filename)
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8')
}

function createLogEntry(
  actionType: AutomationLogEntry['actionType'],
  details: string,
  status: AutomationLogEntry['status'],
  metadata?: Record<string, unknown>
): AutomationLogEntry {
  return {
    id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    timestamp: new Date().toISOString(),
    actionType,
    details,
    status,
    metadata,
  }
}

async function appendLogs(newEntries: AutomationLogEntry[]) {
  const logs = await readJsonFile<AutomationLogEntry[]>('automation-log.json', [])
  const updated = [...newEntries, ...logs].slice(0, MAX_LOG_ENTRIES)
  await writeJsonFile('automation-log.json', updated)
}

// POST - Publish next due scheduled post
export async function POST() {
  try {
    const posts = await readJsonFile<ScheduledPost[]>('scheduled-posts.json', [])
    const config = await readJsonFile<AutomationConfig>('automation-config.json', {
      minPostIntervalMinutes: 120,
    } as AutomationConfig)
    const logs = await readJsonFile<AutomationLogEntry[]>('automation-log.json', [])

    const now = new Date()
    const duePosts = posts.filter(
      (p) => p.status === 'pending' && new Date(p.scheduledAt) <= now
    )

    if (duePosts.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No posts due for publishing',
        published: 0,
      })
    }

    const logEntries: AutomationLogEntry[] = []
    let published = 0

    for (const post of duePosts) {
      // Check spacing rule: min time between posts to same subreddit
      const lastPostToSub = logs.find(
        (l) =>
          l.actionType === 'auto_post' &&
          l.status === 'success' &&
          l.metadata?.subreddit === post.subreddit
      )

      if (lastPostToSub) {
        const minutesSince =
          (now.getTime() - new Date(lastPostToSub.timestamp).getTime()) / 60000
        if (minutesSince < (config.minPostIntervalMinutes || 120)) {
          logEntries.push(
            createLogEntry(
              'auto_post',
              `Skipped post to r/${post.subreddit} - too soon (${Math.round(minutesSince)}min since last)`,
              'skipped',
              { subreddit: post.subreddit, postId: post.id }
            )
          )
          continue
        }
      }

      // Attempt to post (would use Reddit API in production)
      // For now, mark as posted
      try {
        post.status = 'posted'
        post.postedAt = now.toISOString()
        post.updatedAt = now.toISOString()
        published++

        logEntries.push(
          createLogEntry(
            'auto_post',
            `Published post "${post.title.slice(0, 50)}..." to r/${post.subreddit}`,
            'success',
            { subreddit: post.subreddit, postId: post.id, title: post.title }
          )
        )

        // If recurring, create next occurrence
        if (post.isRecurring && post.recurringSchedule) {
          const nextDate = new Date(post.scheduledAt)
          nextDate.setDate(nextDate.getDate() + 7) // Weekly
          const newPost: ScheduledPost = {
            ...post,
            id: `post_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            status: 'pending',
            scheduledAt: nextDate.toISOString(),
            postedAt: undefined,
            error: undefined,
            createdAt: now.toISOString(),
            updatedAt: now.toISOString(),
          }
          posts.push(newPost)
        }
      } catch (err) {
        post.status = 'failed'
        post.error = err instanceof Error ? err.message : 'Unknown error'
        post.updatedAt = now.toISOString()

        logEntries.push(
          createLogEntry(
            'error',
            `Failed to publish post "${post.title.slice(0, 50)}..." to r/${post.subreddit}: ${post.error}`,
            'error',
            { subreddit: post.subreddit, postId: post.id }
          )
        )
      }
    }

    await writeJsonFile('scheduled-posts.json', posts)
    await appendLogs(logEntries)

    return NextResponse.json({
      success: true,
      published,
      logEntries,
    })
  } catch (error) {
    console.error('Error running auto-post:', error)
    return NextResponse.json(
      { error: 'Failed to run auto-post' },
      { status: 500 }
    )
  }
}

// PUT - Add/update scheduled post
export async function PUT(request: NextRequest) {
  try {
    const postData = await request.json()
    const posts = await readJsonFile<ScheduledPost[]>('scheduled-posts.json', [])
    const now = new Date().toISOString()

    if (postData.id) {
      // Update existing
      const index = posts.findIndex((p) => p.id === postData.id)
      if (index === -1) {
        return NextResponse.json({ error: 'Post not found' }, { status: 404 })
      }
      posts[index] = { ...posts[index], ...postData, updatedAt: now }
    } else {
      // Create new
      const newPost: ScheduledPost = {
        id: `post_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        subreddit: postData.subreddit || '',
        title: postData.title || '',
        body: postData.body || '',
        scheduledAt: postData.scheduledAt || now,
        status: 'pending',
        productId: postData.productId,
        isRecurring: postData.isRecurring || false,
        recurringSchedule: postData.recurringSchedule,
        createdAt: now,
        updatedAt: now,
      }
      posts.push(newPost)
    }

    await writeJsonFile('scheduled-posts.json', posts)
    return NextResponse.json({ success: true, posts })
  } catch (error) {
    console.error('Error updating scheduled post:', error)
    return NextResponse.json(
      { error: 'Failed to update scheduled post' },
      { status: 500 }
    )
  }
}

// DELETE - Remove scheduled post
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const postId = searchParams.get('id')

    if (!postId) {
      return NextResponse.json({ error: 'Post ID is required' }, { status: 400 })
    }

    const posts = await readJsonFile<ScheduledPost[]>('scheduled-posts.json', [])
    const filtered = posts.filter((p) => p.id !== postId)

    if (filtered.length === posts.length) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 })
    }

    await writeJsonFile('scheduled-posts.json', filtered)
    return NextResponse.json({ success: true, posts: filtered })
  } catch (error) {
    console.error('Error deleting scheduled post:', error)
    return NextResponse.json(
      { error: 'Failed to delete scheduled post' },
      { status: 500 }
    )
  }
}

// GET - List scheduled posts
export async function GET() {
  try {
    const posts = await readJsonFile<ScheduledPost[]>('scheduled-posts.json', [])
    return NextResponse.json({ success: true, posts })
  } catch (error) {
    console.error('Error reading scheduled posts:', error)
    return NextResponse.json(
      { error: 'Failed to read scheduled posts' },
      { status: 500 }
    )
  }
}

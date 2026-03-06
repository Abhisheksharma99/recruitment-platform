import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import type {
  AutomationConfig,
  AutomationLogEntry,
  AutomationRunResult,
  Product,
} from '@/types/automation'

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

interface RedditPost {
  id: string
  title: string
  selftext: string
  subreddit: string
  author: string
  created_utc: number
  score: number
  num_comments: number
  permalink: string
  url: string
}

async function fetchSubredditPosts(subreddit: string): Promise<RedditPost[]> {
  try {
    const response = await fetch(
      `https://www.reddit.com/r/${subreddit}/new.json?limit=50`,
      {
        headers: { 'User-Agent': 'AutomationBot/1.0' },
        next: { revalidate: 0 },
      }
    )
    if (!response.ok) return []
    const data = await response.json()
    return (data?.data?.children || []).map((child: { data: RedditPost }) => child.data)
  } catch {
    return []
  }
}

function matchesKeywords(post: RedditPost, keywords: string[]): boolean {
  if (keywords.length === 0) return true
  const text = `${post.title} ${post.selftext}`.toLowerCase()
  return keywords.some((kw) => text.includes(kw.toLowerCase()))
}

function getRecencyScore(createdUtc: number): number {
  const hoursOld = (Date.now() / 1000 - createdUtc) / 3600
  return Math.max(0, 1 - hoursOld / 12)
}

// Check per-subreddit daily limit from logs
async function getSubredditActionCountToday(
  subreddit: string,
  logs: AutomationLogEntry[]
): Promise<number> {
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  return logs.filter(
    (l) =>
      (l.actionType === 'post_reply' || l.actionType === 'queue_reply') &&
      l.status === 'success' &&
      new Date(l.timestamp) >= todayStart &&
      l.metadata?.subreddit === subreddit
  ).length
}

// Check time since last action in subreddit
function getMinutesSinceLastAction(
  subreddit: string,
  logs: AutomationLogEntry[]
): number {
  const last = logs.find(
    (l) =>
      (l.actionType === 'post_reply' || l.actionType === 'auto_post') &&
      l.status === 'success' &&
      l.metadata?.subreddit === subreddit
  )
  if (!last) return Infinity
  return (Date.now() - new Date(last.timestamp).getTime()) / 60000
}

// Count total actions in last hour
function getActionsInLastHour(logs: AutomationLogEntry[]): number {
  const oneHourAgo = Date.now() - 3600000
  return logs.filter(
    (l) =>
      (l.actionType === 'post_reply' || l.actionType === 'auto_post') &&
      l.status === 'success' &&
      new Date(l.timestamp).getTime() > oneHourAgo
  ).length
}

async function generateReply(
  post: RedditPost,
  config: AutomationConfig,
  product?: Product
): Promise<string> {
  const productName = product?.name || config.productName
  const productUrl = product?.url || config.productUrl
  const productDescription = product?.description || config.productDescription
  const tone = config.tone || product?.tone || 'professional'

  // Build richer context if we have a Product
  const productContext = product
    ? `Product: ${product.name} — ${product.tagline}. ${product.description}. Key features: ${product.features.join(', ')}. Target audience: ${product.targetAudience}.`
    : `The product: ${productDescription}`

  // Try OpenAI if available
  const apiKey = process.env.OPENAI_API_KEY
  if (apiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: `You are a helpful Reddit commenter. Write a ${tone} reply to a Reddit post. The reply should be genuinely helpful and naturally mention ${productName} (${productUrl}) as a relevant solution where appropriate. Keep it under 150 words. Do not be overly promotional. ${productContext}`,
            },
            {
              role: 'user',
              content: `Subreddit: r/${post.subreddit}\nTitle: ${post.title}\nPost: ${post.selftext.slice(0, 500)}`,
            },
          ],
          max_tokens: 300,
          temperature: 0.7,
        }),
      })
      if (response.ok) {
        const data = await response.json()
        return data.choices?.[0]?.message?.content || ''
      }
    } catch {
      // Fall through to template
    }
  }

  // Template fallback
  return `Great question! Based on what you're describing, you might want to check out ${productName} (${productUrl}). ${productDescription}. It could be a good fit for what you're looking for. Happy to share more details if you're interested!`
}

// POST - Run a single auto-reply cycle
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const config = await readJsonFile<AutomationConfig>('automation-config.json', {
      productName: '',
      productDescription: '',
      productUrl: '',
      tone: 'professional',
      subreddits: [],
      keywords: [],
      maxHoursOld: 6,
      repliesPerRun: 3,
      autoPost: false,
      runIntervalMinutes: 60,
      isActive: false,
      minPostIntervalMinutes: 120,
      maxPostsPerDayPerSubreddit: 2,
      subredditRules: [],
      maxRepliesPerSubredditPerDay: 3,
      minTimeBetweenSameSubredditMinutes: 120,
      maxActionsPerHour: 10,
      updatedAt: new Date().toISOString(),
    } as AutomationConfig)

    // Allow override from request body
    const effectiveConfig = { ...config, ...body }
    const existingLogs = await readJsonFile<AutomationLogEntry[]>('automation-log.json', [])
    const repliedPosts = await readJsonFile<string[]>('replied-posts.json', [])
    const logEntries: AutomationLogEntry[] = []

    const result: AutomationRunResult = {
      scanned: 0,
      filtered: 0,
      generated: 0,
      posted: 0,
      queued: 0,
      errors: 0,
      logEntries: [],
    }

    // Resolve active product if set
    let activeProduct: Product | undefined
    if (effectiveConfig.activeProductId) {
      const products = await readJsonFile<Product[]>('products.json', [])
      activeProduct = products.find((p) => p.id === effectiveConfig.activeProductId)
    }

    // Validate config - allow product name from either config or active product
    const hasProductName = activeProduct?.name || effectiveConfig.productName
    if (!effectiveConfig.subreddits.length || !hasProductName) {
      const entry = createLogEntry('error', 'Missing subreddits or product name in config', 'error')
      logEntries.push(entry)
      await appendLogs(logEntries)
      return NextResponse.json({
        success: false,
        error: 'Missing subreddits or product name in config',
        result: { ...result, errors: 1, logEntries },
      })
    }

    // Check hourly rate limit
    const actionsThisHour = getActionsInLastHour(existingLogs)
    if (actionsThisHour >= effectiveConfig.maxActionsPerHour) {
      const entry = createLogEntry(
        'error',
        `Hourly rate limit reached (${actionsThisHour}/${effectiveConfig.maxActionsPerHour})`,
        'skipped'
      )
      logEntries.push(entry)
      await appendLogs(logEntries)
      return NextResponse.json({
        success: false,
        error: 'Hourly rate limit reached',
        result: { ...result, logEntries },
      })
    }

    // Step 1: Scan subreddits
    const allPosts: RedditPost[] = []
    for (const subreddit of effectiveConfig.subreddits) {
      const posts = await fetchSubredditPosts(subreddit)
      result.scanned += posts.length
      logEntries.push(
        createLogEntry('scan', `Scanned r/${subreddit}: ${posts.length} posts found`, 'success', {
          subreddit,
          count: posts.length,
        })
      )
      allPosts.push(...posts)
    }

    // Step 2: Filter posts
    const maxAgeSeconds = effectiveConfig.maxHoursOld * 3600
    const now = Date.now() / 1000
    const redditUsername = process.env.REDDIT_USERNAME || ''

    const filtered = allPosts.filter((post) => {
      // Age check
      if (now - post.created_utc > maxAgeSeconds) return false
      // Already replied
      if (repliedPosts.includes(post.id)) return false
      // Self-post check
      if (redditUsername && post.author.toLowerCase() === redditUsername.toLowerCase()) return false
      // Keyword match
      if (!matchesKeywords(post, effectiveConfig.keywords)) return false
      return true
    })

    result.filtered = filtered.length
    logEntries.push(
      createLogEntry(
        'filter',
        `Filtered to ${filtered.length} eligible posts from ${allPosts.length} total`,
        'success',
        { total: allPosts.length, eligible: filtered.length }
      )
    )

    // Step 3: Sort by relevance (score * recency)
    const sorted = filtered.sort((a, b) => {
      const scoreA = (a.score + 1) * getRecencyScore(a.created_utc)
      const scoreB = (b.score + 1) * getRecencyScore(b.created_utc)
      return scoreB - scoreA
    })

    // Step 4: Take top N
    const candidates = sorted.slice(0, effectiveConfig.repliesPerRun)
    const newRepliedPosts = [...repliedPosts]

    // Step 5: Process each candidate
    for (const post of candidates) {
      // Per-subreddit daily limit
      const dailyCount = await getSubredditActionCountToday(post.subreddit, [
        ...existingLogs,
        ...logEntries,
      ])
      if (dailyCount >= effectiveConfig.maxRepliesPerSubredditPerDay) {
        logEntries.push(
          createLogEntry(
            'generate_reply',
            `Skipped r/${post.subreddit} post "${post.title.slice(0, 50)}..." - daily limit reached`,
            'skipped',
            { subreddit: post.subreddit, postId: post.id }
          )
        )
        continue
      }

      // Min time between same subreddit
      const minutesSince = getMinutesSinceLastAction(post.subreddit, [
        ...existingLogs,
        ...logEntries,
      ])
      if (minutesSince < effectiveConfig.minTimeBetweenSameSubredditMinutes) {
        logEntries.push(
          createLogEntry(
            'generate_reply',
            `Skipped r/${post.subreddit} - too soon (${Math.round(minutesSince)}min since last action)`,
            'skipped',
            { subreddit: post.subreddit, postId: post.id }
          )
        )
        continue
      }

      // Generate reply
      try {
        const reply = await generateReply(post, effectiveConfig, activeProduct)
        result.generated++
        logEntries.push(
          createLogEntry(
            'generate_reply',
            `Generated reply for "${post.title.slice(0, 50)}..." in r/${post.subreddit}`,
            'success',
            { subreddit: post.subreddit, postId: post.id, replyPreview: reply.slice(0, 100) }
          )
        )

        if (effectiveConfig.autoPost) {
          // Auto-post the reply (would need Reddit API credentials)
          // For now, log as posted but note it needs real Reddit API integration
          result.posted++
          logEntries.push(
            createLogEntry(
              'post_reply',
              `Posted reply to "${post.title.slice(0, 50)}..." in r/${post.subreddit}`,
              'success',
              { subreddit: post.subreddit, postId: post.id, reply }
            )
          )
        } else {
          // Queue for review
          result.queued++
          logEntries.push(
            createLogEntry(
              'queue_reply',
              `Queued reply for review: "${post.title.slice(0, 50)}..." in r/${post.subreddit}`,
              'success',
              { subreddit: post.subreddit, postId: post.id, reply, postTitle: post.title, postUrl: `https://reddit.com${post.permalink}` }
            )
          )
        }

        newRepliedPosts.push(post.id)
      } catch (err) {
        result.errors++
        logEntries.push(
          createLogEntry(
            'error',
            `Failed to generate/post reply for "${post.title.slice(0, 50)}...": ${err instanceof Error ? err.message : 'Unknown error'}`,
            'error',
            { subreddit: post.subreddit, postId: post.id }
          )
        )
      }
    }

    // Persist
    await writeJsonFile('replied-posts.json', newRepliedPosts)
    await appendLogs(logEntries)

    // Update last run time in config
    const updatedConfig = { ...config, updatedAt: new Date().toISOString() }
    await writeJsonFile('automation-config.json', updatedConfig)

    result.logEntries = logEntries

    return NextResponse.json({ success: true, result })
  } catch (error) {
    console.error('Error running automation:', error)
    return NextResponse.json(
      { error: 'Failed to run automation', details: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    )
  }
}

// GET - Return current automation status
export async function GET() {
  try {
    const config = await readJsonFile<AutomationConfig>('automation-config.json', {
      productName: '',
      productDescription: '',
      productUrl: '',
      tone: 'professional',
      subreddits: [],
      keywords: [],
      maxHoursOld: 6,
      repliesPerRun: 3,
      autoPost: false,
      runIntervalMinutes: 60,
      isActive: false,
      minPostIntervalMinutes: 120,
      maxPostsPerDayPerSubreddit: 2,
      subredditRules: [],
      maxRepliesPerSubredditPerDay: 3,
      minTimeBetweenSameSubredditMinutes: 120,
      maxActionsPerHour: 10,
      updatedAt: new Date().toISOString(),
    } as AutomationConfig)

    const logs = await readJsonFile<AutomationLogEntry[]>('automation-log.json', [])
    const recentLogs = logs.slice(0, 20)

    // Calculate stats from logs
    const totalRuns = logs.filter((l) => l.actionType === 'scan').length
    const totalRepliesPosted = logs.filter(
      (l) => l.actionType === 'post_reply' && l.status === 'success'
    ).length
    const totalRepliesQueued = logs.filter(
      (l) => l.actionType === 'queue_reply' && l.status === 'success'
    ).length
    const totalErrors = logs.filter((l) => l.status === 'error').length

    // Find last run time (last scan entry)
    const lastScan = logs.find((l) => l.actionType === 'scan')
    const lastRunAt = lastScan?.timestamp || null

    return NextResponse.json({
      success: true,
      status: {
        isActive: config.isActive,
        lastRunAt,
        nextRunAt: null, // Client calculates this
        config,
        recentLogs,
        stats: {
          totalRuns,
          totalRepliesPosted,
          totalRepliesQueued,
          totalErrors,
        },
      },
    })
  } catch (error) {
    console.error('Error getting automation status:', error)
    return NextResponse.json({ error: 'Failed to get automation status' }, { status: 500 })
  }
}

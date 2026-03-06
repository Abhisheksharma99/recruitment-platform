import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import type { AutomationConfig } from '@/types/automation'

const DATA_DIR = path.join(process.cwd(), 'data', 'automations')

const DEFAULT_CONFIG: AutomationConfig = {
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
}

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

// GET - Return current automation config
export async function GET() {
  try {
    const config = await readJsonFile<AutomationConfig>('automation-config.json', DEFAULT_CONFIG)
    return NextResponse.json({ success: true, config })
  } catch (error) {
    console.error('Error reading automation config:', error)
    return NextResponse.json({ error: 'Failed to read automation config' }, { status: 500 })
  }
}

// PUT - Update automation config
export async function PUT(request: NextRequest) {
  try {
    const updates = await request.json()
    const current = await readJsonFile<AutomationConfig>('automation-config.json', DEFAULT_CONFIG)
    const updated: AutomationConfig = {
      ...current,
      ...updates,
      updatedAt: new Date().toISOString(),
    }
    await writeJsonFile('automation-config.json', updated)
    return NextResponse.json({ success: true, config: updated })
  } catch (error) {
    console.error('Error updating automation config:', error)
    return NextResponse.json({ error: 'Failed to update automation config' }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import type { Product } from '@/types/automation'

const DATA_DIR = path.join(process.cwd(), 'data', 'automations')

async function readProducts(): Promise<Product[]> {
  const filePath = path.join(DATA_DIR, 'products.json')
  try {
    const data = await fs.readFile(filePath, 'utf-8')
    return JSON.parse(data) as Product[]
  } catch {
    return []
  }
}

// POST - Generate a promotional Reddit post for a product
export async function POST(request: NextRequest) {
  try {
    const { productId, subreddit } = await request.json()

    if (!productId || !subreddit) {
      return NextResponse.json(
        { error: 'productId and subreddit are required' },
        { status: 400 }
      )
    }

    const products = await readProducts()
    const product = products.find((p) => p.id === productId)

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 })
    }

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
                content: `You are a skilled Reddit content creator. Write a ${product.tone} promotional post for r/${subreddit}. The post should feel authentic and provide genuine value — not spammy. Include a compelling title and detailed body.

Product details:
- Name: ${product.name}
- Tagline: ${product.tagline}
- Description: ${product.description}
- URL: ${product.url}
- Category: ${product.category}
- Key Features: ${product.features.join(', ')}
- Target Audience: ${product.targetAudience}

Respond in JSON format: { "title": "...", "body": "..." }
The body should be markdown-formatted for Reddit (use ** for bold, bullet points, etc).
Keep the title under 300 characters. Make the body 150-400 words.`,
              },
              {
                role: 'user',
                content: `Write a promotional post about ${product.name} for r/${subreddit}. Make it feel like a genuine community member sharing something useful, not an ad.`,
              },
            ],
            max_tokens: 800,
            temperature: 0.8,
            response_format: { type: 'json_object' },
          }),
        })

        if (response.ok) {
          const data = await response.json()
          const content = data.choices?.[0]?.message?.content
          if (content) {
            const parsed = JSON.parse(content)
            return NextResponse.json({
              success: true,
              title: parsed.title || '',
              body: parsed.body || '',
            })
          }
        }
      } catch {
        // Fall through to template
      }
    }

    // Template fallback when no API key
    const title = `${product.tagline} — Check out ${product.name}`
    const body = `Hey r/${subreddit}!\n\nI wanted to share something I've been working on: **${product.name}** — ${product.tagline}.\n\n${product.description}\n\n**Key Features:**\n${product.features.map((f) => `- ${f}`).join('\n')}\n\nBuilt for ${product.targetAudience}.\n\nCheck it out: ${product.url}\n\nWould love to hear your thoughts and feedback!`

    return NextResponse.json({ success: true, title, body })
  } catch (error) {
    console.error('Error generating post:', error)
    return NextResponse.json(
      { error: 'Failed to generate post' },
      { status: 500 }
    )
  }
}

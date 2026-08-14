/**
 * Multi-provider AI fallback chain.
 *
 * Order: Groq (fastest) → OpenRouter free tier (Nemotron — rate-limit relief)
 *        → Gemini (existing tier-2 in callers) → Hugging Face router (last resort).
 *
 * `groqChat` is a drop-in for the copy-pasted
 * `fetch('https://api.groq.com/openai/v1/chat/completions', …)` blocks across
 * routes: it takes the same OpenAI-format body object and returns a `Response`.
 * On Groq 429/5xx/network failure it retries the request on OpenRouter with
 * the mapped free Nemotron model, then on the Hugging Face router. Non-retryable
 * 4xx responses (bad request, auth) are returned as-is so callers can handle them.
 */

import { toOpenRouterModel, OPENROUTER_MODELS, HF_MODEL } from '@/lib/ai-models'

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'
const HF_URL = 'https://router.huggingface.co/v1/chat/completions'

interface ChatBody {
  model: string
  messages: Array<{ role: string; content: unknown }>
  temperature?: number
  max_tokens?: number
  [key: string]: unknown
}

interface GroqChatOptions {
  /** Force a specific OpenRouter tier (e.g. 'pdf' → Nemotron Nano 12B VL for document parsing) */
  tier?: keyof typeof OPENROUTER_MODELS
}

/** A failure worth retrying on the next provider: rate limit, server error, model gone. */
function shouldFailover(status: number): boolean {
  return status === 429 || status === 404 || status >= 500
}

async function tryProvider(
  url: string,
  apiKey: string,
  body: ChatBody
): Promise<Response | null> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    return response
  } catch {
    return null // network failure → next provider
  }
}

/**
 * Drop-in replacement for direct Groq chat-completions fetches.
 * Tries Groq → OpenRouter (free Nemotron) → Hugging Face router.
 * Gemini remains the callers' own tier-2 (unchanged) and is reached when
 * this returns a non-ok final response.
 */
export async function groqChat(body: ChatBody, options: GroqChatOptions = {}): Promise<Response> {
  let last: Response | null = null

  // TIER 1: Groq
  if (process.env.GROQ_API_KEY) {
    last = await tryProvider(GROQ_URL, process.env.GROQ_API_KEY, body)
    if (last && last.ok) return last
    if (last && !shouldFailover(last.status)) return last
    console.warn(`⚠️ Groq unavailable (${last ? last.status : 'network'}), failing over to OpenRouter…`)
  }

  // TIER 1b: OpenRouter free (Nemotron)
  if (process.env.OPENROUTER_API_KEY) {
    const orBody = { ...body, model: toOpenRouterModel(body.model, options.tier) }
    const response = await tryProvider(OPENROUTER_URL, process.env.OPENROUTER_API_KEY, orBody)
    if (response && response.ok) {
      console.log(`✅ OpenRouter served request via ${orBody.model}`)
      return response
    }
    if (response) last = response
    console.warn(`⚠️ OpenRouter unavailable (${response ? response.status : 'network'}), trying Hugging Face…`)
  }

  // TIER 1c: Hugging Face Inference Providers router
  if (process.env.HF_TOKEN) {
    const hfBody = { ...body, model: HF_MODEL }
    const response = await tryProvider(HF_URL, process.env.HF_TOKEN, hfBody)
    if (response && response.ok) {
      console.log(`✅ Hugging Face router served request via ${HF_MODEL}`)
      return response
    }
    if (response) last = response
  }

  if (last) return last // let the caller's existing error path / Gemini tier take over
  throw new Error('No AI provider configured (set GROQ_API_KEY, OPENROUTER_API_KEY, or HF_TOKEN)')
}

/** Extract which provider/model actually served a groqChat response. */
export function servedBy(response: Response, groqModel: string): string {
  const url = response.url || ''
  if (url.startsWith('https://openrouter.ai')) return `openrouter/${toOpenRouterModel(groqModel)}`
  if (url.startsWith('https://router.huggingface.co')) return `huggingface/${HF_MODEL}`
  return `groq/${groqModel}`
}

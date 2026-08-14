/**
 * Centralized AI model configuration — single source of truth for model IDs.
 *
 * Updated Aug 2026 after Groq/Gemini deprecations:
 *  - llama-3.1-8b-instant, llama-3.3-70b-versatile  → shut down 2026-08-16
 *  - meta-llama/llama-4-maverick-17b-128e-instruct  → shut down 2026-03-09
 *  - gemini-2.0-flash                               → shut down 2026-06-01
 *
 * Every ID is env-overridable so the next migration is config-only — set the
 * env var and restart instead of editing code.
 */

// Groq (primary tier — free tier: 30 RPM / 14,400 RPD)
export const GROQ_MODELS = {
  /** Quick chat, parsing — openai/gpt-oss-20b: production, ~1000 tok/s */
  fast: process.env.GROQ_MODEL_FAST || 'openai/gpt-oss-20b',
  /** Reasoning, generation, evaluation — openai/gpt-oss-120b: production */
  balanced: process.env.GROQ_MODEL_BALANCED || 'openai/gpt-oss-120b',
  /** Hardest tasks; same as balanced until a stronger free tier model ships */
  advanced: process.env.GROQ_MODEL_ADVANCED || 'openai/gpt-oss-120b',
} as const

// Gemini (fallback tier — free tier is Flash/Flash-Lite family only)
export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.7-flash'
export const GEMINI_MODEL_LITE = process.env.GEMINI_MODEL_LITE || 'gemini-3.5-flash-lite'

// OpenRouter free tier (rate-limit relief when Groq is throttled — needs OPENROUTER_API_KEY).
// The :free roster rotates; cross-check https://openrouter.ai/collections/free-models
export const OPENROUTER_MODELS = {
  /** Everyday default — NVIDIA Nemotron 3 Nano 30B */
  fast: process.env.OPENROUTER_MODEL_FAST || 'nvidia/nemotron-3-nano-30b-a3b:free',
  /** Reasoning/generation — Nemotron 3 Super 120B */
  balanced: process.env.OPENROUTER_MODEL_BALANCED || 'nvidia/nemotron-3-super-120b-a12b:free',
  /** Hardest tasks — Nemotron 3 Ultra 550B (1M context) */
  advanced: process.env.OPENROUTER_MODEL_ADVANCED || 'nvidia/nemotron-3-ultra-550b-a55b:free',
  /** PDF/resume/document parsing — Nemotron Nano 12B VL (OCR + document intelligence) */
  pdf: process.env.OPENROUTER_MODEL_PDF || 'nvidia/nemotron-nano-12b-v2-vl:free',
} as const

/** Map a Groq model ID to its OpenRouter free-tier equivalent */
export function toOpenRouterModel(groqModel: string, tier?: keyof typeof OPENROUTER_MODELS): string {
  if (tier) return OPENROUTER_MODELS[tier]
  if (groqModel === GROQ_MODELS.fast) return OPENROUTER_MODELS.fast
  if (groqModel === GROQ_MODELS.advanced) return OPENROUTER_MODELS.advanced
  return OPENROUTER_MODELS.balanced
}

// Hugging Face Inference Providers router (last-resort tier — needs HF_TOKEN).
// OpenAI-compatible endpoint: https://router.huggingface.co/v1/chat/completions
export const HF_MODEL = process.env.HF_MODEL || 'openai/gpt-oss-120b'

// Context-window limits for conversation memory budgeting
export const MODEL_TOKEN_LIMITS: Record<string, number> = {
  [GROQ_MODELS.fast]: 131072,
  [GROQ_MODELS.balanced]: 131072,
  [GEMINI_MODEL]: 1048576,
}

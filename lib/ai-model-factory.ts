/**
 * Centralized AI Model Factory
 *
 * Provides LangChain-compatible AI models with automatic Groq→Gemini fallback
 * for all agents and AI features across the platform.
 */

import { ChatGoogleGenerativeAI } from "@langchain/google-genai"
import { BaseChatModel } from "@langchain/core/language_models/chat_models"
import { GROQ_MODELS, GEMINI_MODEL } from '@/lib/ai-models'
import { groqChat, servedBy } from '@/lib/ai-fallback'

interface AIModelConfig {
  temperature?: number
  maxTokens?: number
  modelType?: 'fast' | 'balanced' | 'advanced' // fast=8b, balanced=70b, advanced=70b
}

/**
 * Creates an AI model with Groq as primary and Gemini as fallback
 * Returns a LangChain-compatible BaseChatModel
 */
export function createAIModel(config: AIModelConfig = {}): BaseChatModel {
  const {
    temperature = 0.7,
    maxTokens = 2048,
    modelType = 'balanced'
  } = config

  // Use Gemini as the LangChain-compatible model for agents
  // Direct API routes use Groq with Gemini fallback via callGroqWithFallback
  const model = new ChatGoogleGenerativeAI({
    model: GEMINI_MODEL,
    temperature,
    maxTokens,
    apiKey: process.env.GEMINI_API_KEY,
  })

  return model
}

/**
 * Direct Groq API call helper for non-LangChain usage
 * Returns text response with automatic Gemini fallback
 */
export async function callGroqWithFallback(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature?: number
  maxTokens?: number
  modelType?: 'fast' | 'balanced' | 'advanced'
}): Promise<{ text: string; modelUsed: string }> {
  const {
    messages,
    temperature = 0.7,
    maxTokens = 2048,
    modelType = 'balanced'
  } = params

  // Map model types to Groq models
  const groqModels = {
    fast: GROQ_MODELS.fast,           // 30 RPM, 14,400 RPD - for quick responses
    balanced: GROQ_MODELS.balanced,    // 30 RPM, 1,000 RPD - for most use cases
    advanced: GROQ_MODELS.balanced     // Same as balanced for now
  }

  const groqModel = groqModels[modelType]

  // TIER 1: Try Groq
  if (process.env.GROQ_API_KEY) {
    try {
      console.log(`🚀 TIER 1: Trying Groq (${groqModel})...`)
      const response = await groqChat({
          model: groqModel,
          messages,
          temperature,
          max_tokens: maxTokens
        })

      if (response.ok) {
        const data = await response.json()
        const text = data.choices?.[0]?.message?.content || ''
        console.log(`✅ Groq succeeded`)
        return {
          text,
          modelUsed: servedBy(response, groqModel)
        }
      } else {
        const error = await response.text()
        throw new Error(`Groq API error: ${response.statusText} - ${error}`)
      }
    } catch (groqError) {
      console.warn('⚠️  Groq TIER 1 failed, falling back to Gemini:', groqError)
    }
  }

  // TIER 2: Fallback to Gemini
  try {
    console.log(`🚀 TIER 2: Trying Gemini (${GEMINI_MODEL}) as fallback...`)
    const { GoogleGenerativeAI } = await import("@google/generative-ai")
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
    const model = genAI.getGenerativeModel({
      model: GEMINI_MODEL,
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
      }
    })

    // Convert messages to Gemini format (only keep user messages, combine system into first user message)
    const systemMessage = messages.find(m => m.role === 'system')?.content || ''
    const userMessages = messages.filter(m => m.role === 'user')
    const firstUserMessage = userMessages[0]?.content || ''

    const prompt = systemMessage
      ? `${systemMessage}\n\nUser: ${firstUserMessage}`
      : firstUserMessage

    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()

    console.log('✅ Gemini succeeded')
    return {
      text,
      modelUsed: `gemini/${GEMINI_MODEL}`
    }
  } catch (geminiError) {
    console.error('❌ Gemini TIER 2 also failed:', geminiError)
    throw new Error('All AI providers failed')
  }
}

/**
 * Get the appropriate model name based on use case
 */
export function getRecommendedModel(useCase:
  | 'chat'                    // General chat, light responses
  | 'reasoning'               // Complex reasoning, analysis
  | 'parsing'                 // Data extraction, parsing
  | 'generation'              // Content generation
  | 'evaluation'              // Test scoring, evaluation
): 'fast' | 'balanced' | 'advanced' {
  const modelMap = {
    chat: 'fast' as const,           // GROQ_MODELS.fast
    reasoning: 'balanced' as const,   // GROQ_MODELS.balanced
    parsing: 'fast' as const,         // GROQ_MODELS.fast
    generation: 'balanced' as const,  // GROQ_MODELS.balanced
    evaluation: 'balanced' as const   // GROQ_MODELS.balanced
  }

  return modelMap[useCase]
}

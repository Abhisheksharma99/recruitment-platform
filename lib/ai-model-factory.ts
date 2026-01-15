/**
 * Centralized AI Model Factory
 *
 * Provides LangChain-compatible AI models with automatic Groq→Gemini fallback
 * for all agents and AI features across the platform.
 */

import { ChatGoogleGenerativeAI } from "@langchain/google-genai"
import { BaseChatModel } from "@langchain/core/language_models/chat_models"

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

  // For now, we use Gemini directly since LangChain doesn't have Groq support yet
  // The API routes handle Groq fallback directly
  // Agents use this Gemini model as the reliable provider

  const model = new ChatGoogleGenerativeAI({
    model: "gemini-2.5-flash",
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
    fast: 'llama-3.1-8b-instant',           // 30 RPM, 14,400 RPD - for quick responses
    balanced: 'llama-3.3-70b-versatile',    // 30 RPM, 1,000 RPD - for most use cases
    advanced: 'llama-3.3-70b-versatile'     // Same as balanced for now
  }

  const groqModel = groqModels[modelType]

  // TIER 1: Try Groq
  if (process.env.GROQ_API_KEY) {
    try {
      console.log(`🚀 TIER 1: Trying Groq (${groqModel})...`)
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: groqModel,
          messages,
          temperature,
          max_tokens: maxTokens
        })
      })

      if (response.ok) {
        const data = await response.json()
        const text = data.choices?.[0]?.message?.content || ''
        console.log(`✅ Groq succeeded`)
        return {
          text,
          modelUsed: `groq/${groqModel}`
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
    console.log('🚀 TIER 2: Trying Gemini (gemini-2.5-flash) as fallback...')
    const { GoogleGenerativeAI } = await import("@google/generative-ai")
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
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
      modelUsed: 'gemini/gemini-2.5-flash'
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
    chat: 'fast' as const,           // llama-3.1-8b-instant
    reasoning: 'balanced' as const,   // llama-3.3-70b-versatile
    parsing: 'fast' as const,         // llama-3.1-8b-instant
    generation: 'balanced' as const,  // llama-3.3-70b-versatile
    evaluation: 'balanced' as const   // llama-3.3-70b-versatile
  }

  return modelMap[useCase]
}

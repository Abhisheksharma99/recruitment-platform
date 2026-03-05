/**
 * AI Provider Wrapper
 * Provides unified interface for calling AI models with Groq+Gemini fallback
 */

export type UseCase =
  | 'chat'
  | 'reasoning'
  | 'parsing'
  | 'generation'
  | 'evaluation'
  | 'analysis'
  | 'vision';

export interface AIMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface CallAIOptions {
  prompt?: string;           // Single prompt (backward compatible)
  messages?: AIMessage[];    // Message array for conversation history (NEW)
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  useCase?: UseCase;
}

interface CallAIResponse {
  content: string;
  modelUsed: string;
  tokensUsed?: number;
}

/**
 * Call AI with automatic Groq->Gemini fallback
 * Supports both single prompts (backward compatible) and message arrays (for conversation history)
 */
export async function callAI(options: CallAIOptions): Promise<CallAIResponse> {
  const {
    prompt,
    messages: providedMessages,
    systemPrompt = 'You are a helpful AI assistant for a recruitment platform.',
    temperature = 0.7,
    maxTokens = 2048,
    useCase = 'chat'
  } = options;

  // Map use cases to model types
  const modelTypeMap: Record<UseCase, 'fast' | 'balanced' | 'advanced'> = {
    chat: 'fast',
    reasoning: 'balanced',
    parsing: 'fast',
    generation: 'balanced',
    evaluation: 'balanced',
    analysis: 'balanced',
    vision: 'balanced'
  };

  const modelType = modelTypeMap[useCase];

  // Map model types to Groq models
  const groqModels = {
    fast: 'llama-3.1-8b-instant',
    balanced: 'llama-3.3-70b-versatile',
    advanced: 'llama-3.3-70b-versatile'
  };

  const groqModel = groqModels[modelType];

  // Build message array - support both old (prompt) and new (messages) patterns
  let messages: AIMessage[];

  if (providedMessages && providedMessages.length > 0) {
    // NEW: Use provided message array (conversation history)
    messages = providedMessages;
    console.log(`💬 Using conversation history: ${messages.length} messages`);
  } else if (prompt) {
    // OLD: Convert single prompt to message array (backward compatible)
    messages = [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: prompt }
    ];
    console.log(`💬 Using single prompt (backward compatible)`);
  } else {
    throw new Error('Either prompt or messages must be provided');
  }

  // TIER 1: Try Groq
  if (process.env.GROQ_API_KEY) {
    try {
      console.log(`🚀 TIER 1: Trying Groq (${groqModel}) for ${useCase}...`);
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
      });

      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || '';
        const tokensUsed = data.usage?.total_tokens || 0;

        console.log(`✅ Groq succeeded for ${useCase}`);
        return {
          content,
          modelUsed: `groq/${groqModel}`,
          tokensUsed
        };
      } else {
        const error = await response.text();
        throw new Error(`Groq API error: ${response.statusText} - ${error}`);
      }
    } catch (groqError) {
      console.warn(`⚠️  Groq TIER 1 failed for ${useCase}, falling back to Gemini:`, groqError);
    }
  }

  // TIER 2: Fallback to Gemini
  try {
    console.log(`🚀 TIER 2: Trying Gemini (gemini-2.0-flash) as fallback for ${useCase}...`);
    const { GoogleGenerativeAI } = await import("@google/generative-ai");
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

    let content: string;
    let tokensUsed: number;

    // Check if we have conversation history
    if (messages.length > 2) {
      // Multi-turn conversation - use chat API
      const systemMessage = messages.find(m => m.role === 'system');
      const conversationMessages = messages.filter(m => m.role !== 'system');

      const model = genAI.getGenerativeModel({
        model: "gemini-2.0-flash",
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
        },
        systemInstruction: systemMessage?.content || systemPrompt
      });

      // Build chat history (all except last message)
      const history = conversationMessages.slice(0, -1).map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }]
      }));

      const chat = model.startChat({ history });

      // Send the last message
      const lastMessage = conversationMessages[conversationMessages.length - 1];
      const result = await chat.sendMessage(lastMessage.content);
      const response = await result.response;
      content = response.text();

      // Estimate tokens
      const totalContent = messages.map(m => m.content).join(' ') + content;
      tokensUsed = Math.ceil(totalContent.length / 4);
    } else {
      // Single-turn - use simple generation
      const model = genAI.getGenerativeModel({
        model: "gemini-2.0-flash",
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
        }
      });

      const systemMessage = messages.find(m => m.role === 'system');
      const userMessage = messages.find(m => m.role === 'user');

      const fullPrompt = systemMessage
        ? `${systemMessage.content}\n\n${userMessage?.content || ''}`
        : userMessage?.content || '';

      const result = await model.generateContent(fullPrompt);
      const response = await result.response;
      content = response.text();

      // Estimate tokens (rough: ~4 chars per token)
      tokensUsed = Math.ceil((fullPrompt.length + content.length) / 4);
    }

    console.log(`✅ Gemini succeeded for ${useCase}`);
    return {
      content,
      modelUsed: 'gemini/gemini-2.0-flash',
      tokensUsed
    };
  } catch (geminiError) {
    console.error(`❌ Gemini TIER 2 also failed for ${useCase}:`, geminiError);
    throw new Error(`All AI providers failed: ${geminiError instanceof Error ? geminiError.message : 'Unknown error'}`);
  }
}

/**
 * Stream AI response with automatic Groq->Gemini fallback
 * Streams chunks of text as they become available from the AI provider
 */
export async function* callAIStream(options: CallAIOptions): AsyncGenerator<string, void, unknown> {
  const {
    prompt,
    messages: providedMessages,
    systemPrompt = 'You are a helpful AI assistant for a recruitment platform.',
    temperature = 0.7,
    maxTokens = 2048,
    useCase = 'chat'
  } = options;

  // Build message array
  let messages: AIMessage[];
  if (providedMessages && providedMessages.length > 0) {
    messages = providedMessages;
  } else if (prompt) {
    messages = [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: prompt }
    ];
  } else {
    throw new Error('Either prompt or messages must be provided');
  }

  const groqModels = {
    fast: 'llama-3.1-8b-instant',
    balanced: 'llama-3.3-70b-versatile',
    advanced: 'llama-3.3-70b-versatile'
  };

  const modelTypeMap: Record<UseCase, 'fast' | 'balanced' | 'advanced'> = {
    chat: 'fast', reasoning: 'balanced', parsing: 'fast',
    generation: 'balanced', evaluation: 'balanced', analysis: 'balanced', vision: 'balanced'
  };
  const groqModel = groqModels[modelTypeMap[useCase]];

  // TIER 1: Try Groq streaming
  if (process.env.GROQ_API_KEY) {
    try {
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
          max_tokens: maxTokens,
          stream: true
        })
      });

      if (response.ok && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('data: ') && trimmed !== 'data: [DONE]') {
              try {
                const json = JSON.parse(trimmed.slice(6));
                const content = json.choices?.[0]?.delta?.content;
                if (content) {
                  yield content;
                }
              } catch {
                // Skip malformed JSON chunks
              }
            }
          }
        }
        return;
      }
    } catch (groqError) {
      console.warn(`Groq streaming failed, falling back to Gemini:`, groqError);
    }
  }

  // TIER 2: Gemini streaming
  try {
    const { GoogleGenerativeAI } = await import("@google/generative-ai");
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      generationConfig: { temperature, maxOutputTokens: maxTokens }
    });

    const systemMessage = messages.find(m => m.role === 'system');
    const userMessage = messages.find(m => m.role === 'user');
    const fullPrompt = systemMessage
      ? `${systemMessage.content}\n\n${userMessage?.content || ''}`
      : userMessage?.content || '';

    const result = await model.generateContentStream(fullPrompt);

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        yield text;
      }
    }
  } catch (geminiError) {
    // Final fallback: non-streaming
    console.error('Gemini streaming failed, using non-streaming fallback:', geminiError);
    const response = await callAI(options);
    yield response.content;
  }
}

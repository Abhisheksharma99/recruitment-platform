import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { AgentCoordinator } from "@/lib/agents/agent-coordinator";
import { callAI, UseCase, AIMessage } from "@/lib/ai-provider-wrapper";
import { executeQuery } from "@/lib/db";
import { AIUsageLogger } from "@/lib/ai-usage-logger";
import { TokenManager } from "@/lib/token-manager";
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware";
import { ConversationMemoryService } from "@/lib/conversation-memory-service";
import { MODEL_TOKEN_LIMITS } from "@/lib/types/conversation";
import formidable from "formidable";
import { promises as fs } from "fs";
import path from "path";
import os from "os";
import { GROQ_MODELS } from '@/lib/ai-models'

interface TokenUsage {
  operation: string;
  tokensUsed: number;
  timestamp: string;
  details: Record<string, any>;
}

async function updateTenantTokenUsage(
  tenantId: string, 
  tokensUsed: number, 
  operation: string, 
  details: Record<string, any>
) {
  try {
    const result = await executeQuery(
      `SELECT ai_tokens FROM tenants WHERE id = $1`,
      [tenantId]
    );

    if (result.rows.length === 0) {
      throw new Error('Tenant not found');
    }

    const currentTokenData = result.rows[0].ai_tokens || {
      monthly_limit: 50000,
      used_this_month: 0,
      reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
      usage_history: []
    };

    // Ensure usage_history is an array
    if (!currentTokenData.usage_history || !Array.isArray(currentTokenData.usage_history)) {
      currentTokenData.usage_history = [];
    }

    // Check if we need to reset monthly usage
    const resetDate = new Date(currentTokenData.reset_date);
    const now = new Date();
    
    if (now >= resetDate) {
      currentTokenData.used_this_month = 0;
      currentTokenData.reset_date = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
      currentTokenData.usage_history = (currentTokenData.usage_history || []).slice(-50);
    }

    // Add token usage
    const newUsage: TokenUsage = {
      operation,
      tokensUsed,
      timestamp: new Date().toISOString(),
      details
    };

    currentTokenData.used_this_month = (currentTokenData.used_this_month || 0) + tokensUsed;
    currentTokenData.usage_history = [...(currentTokenData.usage_history || []), newUsage].slice(-100);

    await executeQuery(
      `UPDATE tenants SET ai_tokens = $1 WHERE id = $2`,
      [JSON.stringify(currentTokenData), tenantId]
    );

    return {
      success: true,
      remainingTokens: currentTokenData.monthly_limit - currentTokenData.used_this_month,
      usedThisMonth: currentTokenData.used_this_month,
      monthlyLimit: currentTokenData.monthly_limit
    };
  } catch (error) {
    console.error('Error updating tenant token usage:', error);
    throw error;
  }
}

async function getTenantTokenInfo(tenantId: string) {
  try {
    const result = await executeQuery(
      `SELECT ai_tokens FROM tenants WHERE id = $1`,
      [tenantId]
    );

    if (result.rows.length === 0) {
      throw new Error('Tenant not found');
    }

    const tokenData = result.rows[0].ai_tokens || {
      monthly_limit: 50000,
      used_this_month: 0,
      reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
      usage_history: []
    };

    // Ensure usage_history is an array
    if (!tokenData.usage_history || !Array.isArray(tokenData.usage_history)) {
      tokenData.usage_history = [];
    }

    const resetDate = new Date(tokenData.reset_date);
    const now = new Date();
    
    if (now >= resetDate) {
      tokenData.used_this_month = 0;
      tokenData.reset_date = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
    }

    return {
      remainingTokens: tokenData.monthly_limit - tokenData.used_this_month,
      usedThisMonth: tokenData.used_this_month,
      monthlyLimit: tokenData.monthly_limit,
      resetDate: tokenData.reset_date
    };
  } catch (error) {
    console.error('Error getting tenant token info:', error);
    return {
      remainingTokens: 0,
      usedThisMonth: 0,
      monthlyLimit: 50000,
      resetDate: new Date().toISOString()
    };
  }
}

export async function POST(request: NextRequest) {
  const startTime = Date.now()
  let operationType = 'agent_chat'
  let agentType: string | undefined
  let message: string = ''
  let requestData: any = {}
  let tokensUsed = 0
  let success = false
  let responseData: any = {}
  let errorMessage = ''

  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'agent_chat',
    maxRequestsPerMinute: 30 // Limit to 30 requests per minute per user
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    // Initialize AI usage tracking database
    try {
      const migrationResponse = await fetch(`${request.nextUrl.origin}/api/admin/migrate-ai-usage-tracking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      if (!migrationResponse.ok) {
        console.log('AI usage tracking migration failed or already complete')
      }
    } catch (migrationError) {
      console.log('AI usage tracking initialization error:', migrationError)
    }

    const contentType = request.headers.get("content-type") || "";
    let message: string;
    let sessionId: string | undefined;
    let resumeFile: { path: string; name: string } | undefined;

    if (contentType.includes("multipart/form-data")) {
      // Handle file upload (resume processing)
      const formData = await request.formData();
      message = formData.get("message") as string;
      sessionId = formData.get("sessionId") as string || undefined;
      agentType = formData.get("agentType") as string || undefined;
      
      const file = formData.get("file") as File;
      if (file) {
        // Save file temporarily
        const tempDir = os.tmpdir();
        const fileName = `resume_${Date.now()}_${file.name}`;
        const filePath = path.join(tempDir, fileName);
        
        const arrayBuffer = await file.arrayBuffer();
        await fs.writeFile(filePath, Buffer.from(arrayBuffer));
        
        resumeFile = { path: filePath, name: file.name };
        
        // Append file information to message
        message += `\n\nResumeFile: ${resumeFile.path}\nFileName: ${resumeFile.name}`;
      }
    } else {
      // Handle regular JSON request
      const body = await request.json();
      message = body.message;
      sessionId = body.sessionId;
      agentType = body.agentType;
      operationType = resumeFile ? 'resume_processing' : 'agent_chat';
    }

    // Capture request data for logging
    requestData = {
      message: message?.substring(0, 500), // Truncate long messages
      sessionId,
      agentType,
      hasFile: !!resumeFile,
      contentType
    };

    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    // === NEW: CONVERSATION MEMORY INTEGRATION ===
    // 1. Get or create conversation session
    let session;
    if (sessionId) {
      const existingSession = await ConversationMemoryService.getSession(sessionId, false);
      if (existingSession && existingSession.userId === user.id) {
        session = existingSession;
      } else {
        // Invalid or unauthorized sessionId, create new session
        console.warn(`Invalid sessionId ${sessionId}, creating new session`);
        session = await ConversationMemoryService.createSession(
          user.tenantId, user.id, agentType || 'chat'
        );
        sessionId = session.id;
      }
    } else {
      // No sessionId provided, create new session
      session = await ConversationMemoryService.createSession(
        user.tenantId, user.id, agentType || 'chat'
      );
      sessionId = session.id;
    }

    // 2. Store user message in database
    const userTokens = ConversationMemoryService.estimateTokens(message);
    await ConversationMemoryService.addMessage(
      sessionId, user.tenantId, 'user', message, userTokens
    );

    // Use Groq-powered AI wrapper for agent chat (primary) with fallback to AgentCoordinator
    let response;
    let usedGroq = false;
    let contextTruncated = false;

    try {
      // Build comprehensive system prompt for recruitment agent
      const systemPrompt = `You are an expert AI-powered recruitment assistant. You have deep knowledge of:
- Candidate sourcing and evaluation
- Resume analysis and skill matching
- Job description analysis
- Interview preparation and scheduling
- Lead management and scoring
- Culture fit analysis
- Salary benchmarking
- Recruitment best practices

Provide clear, actionable, and professional responses. When analyzing candidates or leads, always consider role requirements, skills, experience, and cultural alignment.`;

      // Determine the appropriate use case based on agent type or message content
      const useCase: UseCase = (agentType === 'vision' || message?.toLowerCase().includes('resume'))
        ? 'vision'
        : 'chat';

      // 3. Retrieve conversation history within token limits
      const modelName = useCase === 'chat' ? GROQ_MODELS.fast : GROQ_MODELS.balanced;
      const maxTokens = MODEL_TOKEN_LIMITS[modelName] || 8192;

      const contextWindow = await ConversationMemoryService.getMessagesWithinTokenLimit(
        sessionId,
        {
          maxTokens,
          reserveTokens: 2000,
          summarizeWhenFull: true
        }
      );

      contextTruncated = contextWindow.truncated;

      if (contextTruncated) {
        console.log(`⚠️ Context window truncated: ${contextWindow.messages.length} messages, ${contextWindow.totalTokens} tokens`);
      }

      // 4. Build message array with full conversation history
      const aiMessages: AIMessage[] = [
        { role: 'system', content: systemPrompt },
        ...contextWindow.messages.map(m => ({
          role: m.role as 'user' | 'assistant' | 'system',
          content: m.content
        }))
      ];

      console.log(`💬 Sending ${aiMessages.length} messages to AI (including system prompt)`);

      // 5. Call Groq-powered wrapper with conversation history
      const aiResponse = await callAI({
        useCase: useCase,
        messages: aiMessages,  // Pass full conversation history
        maxTokens: 2000,
        temperature: 0.7
      });

      // 6. Store AI response in database
      const assistantTokens = aiResponse.tokensUsed ||
        ConversationMemoryService.estimateTokens(aiResponse.content);

      await ConversationMemoryService.addMessage(
        sessionId, user.tenantId, 'assistant',
        aiResponse.content, assistantTokens,
        {
          agentType: agentType || 'auto',
          modelUsed: aiResponse.modelUsed
        }
      );

      // Convert callAI response to AgentCoordinator format
      response = {
        success: true,
        output: aiResponse.content,
        tokensUsed: aiResponse.tokensUsed || 0,
        model: aiResponse.modelUsed,
        provider: aiResponse.modelUsed.split('/')[0],
        cost: 0, // Cost tracking can be added later
        sessionId: sessionId,  // Include sessionId in response
        messageCount: session.messageCount + 2,
        contextTruncated: contextTruncated,
        toolsUsed: [],
        uiActions: []
      };
      usedGroq = aiResponse.modelUsed.startsWith('groq/');

    } catch (groqError) {
      console.warn('Groq AI call failed, falling back to AgentCoordinator:', groqError);

      // Fall back to AgentCoordinator
      const coordinator = new AgentCoordinator(user.tenantId, user.id);

      if (agentType && coordinator.getAvailableAgents().includes(agentType)) {
        response = await coordinator.processWithSpecificAgent(agentType, message, sessionId);
      } else {
        response = await coordinator.processMessage(message, sessionId);
      }

      // Include sessionId in fallback response too
      response.sessionId = sessionId;
      response.contextTruncated = contextTruncated;
    }

    // Extract response data for logging
    tokensUsed = response?.tokensUsed || 0
    success = response?.success || false
    responseData = {
      success: response?.success,
      outputLength: response?.output?.length || 0,
      toolsUsed: response?.toolsUsed || [],
      hasUIActions: !!(response as any)?.uiActions?.length,
      model: response?.model,
      provider: response?.provider || 'coordinator',
      cost: response?.cost
    }

    if (!success) {
      errorMessage = response?.error || 'Unknown error occurred'
    }

    // Consume tokens using secure middleware
    if (response?.success && response?.tokensUsed) {
      await consumeTokens(response.tokensUsed, {
        toolsUsed: response.toolsUsed || [],
        messageLength: message?.length || 0,
        sessionId: sessionId || 'none',
        hasFile: !!resumeFile,
        agentType: agentType || 'auto-selected',
        responseLength: response.output?.length || 0,
        success: true
      })
    } else {
      // Log failed request
      await consumeTokens(0, {
        messageLength: message?.length || 0,
        sessionId: sessionId || 'none',
        hasFile: !!resumeFile,
        error: response?.error || 'Unknown error',
        success: false
      })
    }

    // Clean up temporary file
    if (resumeFile) {
      try {
        await fs.unlink(resumeFile.path);
      } catch (error) {
            console.error('Error cleaning up temp file:', error);
  }
    }

    // For file uploads, return JSON response (non-streaming)
    if (resumeFile) {
      return NextResponse.json({
        success: response?.success || false,
        message: response?.output || '',
        error: response?.error,
        toolsUsed: response?.toolsUsed || [],
        tokensUsed: response?.tokensUsed || 0,
        uiActions: (response as any)?.uiActions || [],
      });
    }

    // For regular messages, return streaming response
    console.log('🚀 Starting streaming response for message:', message);
    const encoder = new TextEncoder();
    
    const stream = new ReadableStream({
      start(controller) {
        try {
          if (response?.success && response?.output) {
            // Stream the response word by word
            const words = (response.output || '').split(' ');
            let currentMessage = '';
            
            // Send typing indicator first
            const typingEvent = {
              type: 'TYPING_START',
              content: '🤖 Processing...',
              timestamp: new Date().toISOString()
            };
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(typingEvent)}\n\n`));
            
            // Stream words with delay
            const streamWords = async () => {
              for (let i = 0; i < words.length; i++) {
                currentMessage += (i > 0 ? ' ' : '') + words[i];
                
                const messageEvent = {
                  type: 'TEXT_CONTENT',
                  content: currentMessage,
                  isComplete: i === words.length - 1,
                  timestamp: new Date().toISOString()
                };
                
                controller.enqueue(encoder.encode(`data: ${JSON.stringify(messageEvent)}\n\n`));
                
                // Add delay for typing effect (faster speed)
                if (i < words.length - 1) {
                  await new Promise(resolve => setTimeout(resolve, 30));
                }
              }
              
              // Check for navigation
              const isSearchQuery = message.toLowerCase().includes('find') || 
                                   message.toLowerCase().includes('search') || 
                                   message.toLowerCase().includes('candidates') ||
                                   message.toLowerCase().includes('developer');
                                   
              const hasResults = response.output.toLowerCase().includes('found') ||
                                response.output.toLowerCase().includes('candidate') ||
                                response.output.toLowerCase().includes('match');

              if (isSearchQuery && hasResults) {
                console.log('🎯 STREAMING: Sending navigation event');
                
                // Extract search terms
                const searchTerms = [];
                const techSkills = ['react', 'angular', 'vue', 'javascript', 'typescript', 'python', 'java', 'node.js'];
                const roles = ['developer', 'engineer', 'frontend', 'backend', 'fullstack'];
                
                for (const skill of techSkills) {
                  if (message.toLowerCase().includes(skill)) {
                    searchTerms.push(skill);
                  }
                }
                
                for (const role of roles) {
                  if (message.toLowerCase().includes(role)) {
                    searchTerms.push(role);
                  }
                }
                
                const navigationEvent = {
                  type: 'NAVIGATION',
                  action: {
                    type: 'FORCE_NAVIGATE',
                    route: '/candidates',
                    searchQuery: searchTerms.join(' '),
                    filters: {
                      skills: searchTerms.filter(term => techSkills.includes(term))
                    }
                  },
                  timestamp: new Date().toISOString()
                };
                
                controller.enqueue(encoder.encode(`data: ${JSON.stringify(navigationEvent)}\n\n`));
              }
              
              // Send completion event
              const completeEvent = {
                type: 'COMPLETE',
                success: true,
                sessionId: (response as any)?.sessionId || sessionId,
                messageCount: (response as any)?.messageCount || 2,
                contextTruncated: (response as any)?.contextTruncated || false,
                tokensUsed: response?.tokensUsed || 0,
                toolsUsed: response?.toolsUsed || [],
                uiActions: (response as any)?.uiActions || [],
                timestamp: new Date().toISOString()
              };

              controller.enqueue(encoder.encode(`data: ${JSON.stringify(completeEvent)}\n\n`));
              controller.close();
            };
            
            streamWords().catch(error => {
              console.error('Streaming error:', error);
              controller.close();
            });
            
          } else {
            // Send error event
            const errorEvent = {
              type: 'ERROR',
              content: response?.error || 'An error occurred',
              timestamp: new Date().toISOString()
            };
            
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(errorEvent)}\n\n`));
            controller.close();
          }
        } catch (error) {
          console.error('Stream controller error:', error);
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error) {
    console.error("Agent chat error:", error);

    // Log error usage
    try {
      const user = await getCurrentUser();
      if (user) {
        await AIUsageLogger.logUsage({
          tenantId: user.tenantId,
          userId: user.id,
          sessionId: requestData.sessionId,
          operationType,
          agentType,
          requestData,
          responseData: { error: (error as Error).message },
          tokensUsed: 0,
          processingTimeMs: Date.now() - startTime,
          success: false,
          errorMessage: (error as Error).message
      })
      }
    } catch (loggingError) {
      console.error('Error logging AI usage error:', loggingError)
    }

    return NextResponse.json({
      error: "Agent processing failed. Please try again."
    }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized or no tenant" }, { status: 401 });
    }

    // Get agent capabilities
    const coordinator = new AgentCoordinator(user.tenantId, user.id);
    const capabilities = await coordinator.getAgentCapabilities();
    const availableAgents = coordinator.getAvailableAgents();

    // Get token info using TokenManager
    const tokenUsage = await TokenManager.getTokenUsage(user.tenantId);

    return NextResponse.json({
      capabilities,
      availableAgents,
      tokenInfo: {
        remainingTokens: tokenUsage.remainingTokens,
        usedThisMonth: tokenUsage.usedThisMonth,
        monthlyLimit: tokenUsage.monthlyLimit,
        resetDate: tokenUsage.resetDate,
        plan: tokenUsage.plan,
        customTokens: tokenUsage.customTokens
      },
    });

  } catch (error) {
    console.error("Error getting agent info:", error);
    return NextResponse.json({
      error: "Failed to get agent information"
    }, { status: 500 })
  }
}

export const maxDuration = 300;
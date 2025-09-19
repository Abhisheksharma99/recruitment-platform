import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { AgentCoordinator } from "@/lib/agents/agent-coordinator";
import { executeQuery } from "@/lib/db";
import formidable from "formidable";
import { promises as fs } from "fs";
import path from "path";
import os from "os";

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
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized or no tenant" }, { status: 401 });
    }

    // Check token balance
    const tokenInfo = await getTenantTokenInfo(user.tenantId);
    if (tokenInfo.remainingTokens <= 0) {
      return NextResponse.json({ 
        error: "No AI tokens remaining. Please contact support to upgrade your plan.",
        tokenInfo
      }, { status: 402 });
    }

    const contentType = request.headers.get("content-type") || "";
    let message: string;
    let sessionId: string | undefined;
    let agentType: string | undefined;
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
    }

    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    // Initialize agent coordinator
    const coordinator = new AgentCoordinator(user.tenantId, user.id);
    
    // Process the message
    let response;
    if (agentType && coordinator.getAvailableAgents().includes(agentType)) {
      response = await coordinator.processWithSpecificAgent(agentType, message, sessionId);
    } else {
      response = await coordinator.processMessage(message, sessionId);
    }

    // Update token usage if successful
    if (response?.success && response?.tokensUsed) {
      try {
        await updateTenantTokenUsage(
          user.tenantId,
          response.tokensUsed,
          'agent_chat',
          {
            toolsUsed: response.toolsUsed || [],
            messageLength: message?.length || 0,
            sessionId: sessionId || 'none',
            hasFile: !!resumeFile,
          }
        );
      } catch (tokenError) {
        console.error('Error updating token usage:', tokenError);
        // Continue with response even if token update fails
      }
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
    return NextResponse.json({ 
      error: "Agent processing failed. Please try again." 
    }, { status: 500 });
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

    // Get token info
    const tokenInfo = await getTenantTokenInfo(user.tenantId);

    return NextResponse.json({
      capabilities,
      availableAgents,
      tokenInfo,
    });

  } catch (error) {
    console.error("Error getting agent info:", error);
    return NextResponse.json({ 
      error: "Failed to get agent information" 
    }, { status: 500 });
  }
}

export const maxDuration = 300;
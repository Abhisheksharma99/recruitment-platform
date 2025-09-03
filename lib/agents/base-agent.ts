import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { PromptTemplate } from "@langchain/core/prompts";
import { AgentExecutor, createReactAgent } from "langchain/agents";
import { Tool } from "@langchain/core/tools";
import { z } from "zod";
import { Client } from "langsmith";

export interface AgentConfig {
  model: BaseChatModel;
  tools: Tool[];
  systemPrompt: string;
  maxIterations?: number;
  verbose?: boolean;
  tenantId: string;
  userId: string;
}

export interface AgentResponse {
  success: boolean;
  output: string;
  error?: string;
  intermediate_steps?: any[];
  usage?: {
    tokensUsed: number;
    operation: string;
  };
}

export abstract class BaseAgent {
  protected model: BaseChatModel;
  protected tools: Tool[];
  protected systemPrompt: string;
  protected maxIterations: number;
  protected verbose: boolean;
  protected tenantId: string;
  protected userId: string;
  protected langSmithClient?: Client;
  protected agentExecutor?: AgentExecutor;

  constructor(config: AgentConfig) {
    this.model = config.model;
    this.tools = config.tools;
    this.systemPrompt = config.systemPrompt;
    this.maxIterations = config.maxIterations ?? 5;
    this.verbose = config.verbose ?? false;
    this.tenantId = config.tenantId;
    this.userId = config.userId;

    // Initialize LangSmith client if API key is provided
    if (process.env.LANGCHAIN_API_KEY) {
      this.langSmithClient = new Client({
        apiKey: process.env.LANGCHAIN_API_KEY,
      });
    }
  }

  protected async initializeAgent(): Promise<AgentExecutor> {
    if (!this.agentExecutor) {
      // Create a ReAct prompt that works better with Gemini
      const prompt = PromptTemplate.fromTemplate(`
        ${this.systemPrompt}
        
        You have access to the following tools:
        {tools}
        
        Use the following format:
        
        Question: the input question you must answer
        Thought: you should always think about what to do
        Action: the action to take, should be one of [{tool_names}]
        Action Input: the input to the action
        Observation: the result of the action
        ... (this Thought/Action/Action Input/Observation can repeat N times)
        Thought: I now know the final answer
        Final Answer: the final answer to the original input question
        
        Question: {input}
        Thought: Let me analyze this request and decide what tools to use.
        {agent_scratchpad}
      `);

      const agent = await createReactAgent({
        llm: this.model,
        tools: this.tools,
        prompt,
      });

      this.agentExecutor = new AgentExecutor({
        agent,
        tools: this.tools,
        maxIterations: this.maxIterations,
        verbose: this.verbose,
      });
    }

    return this.agentExecutor;
  }

  async execute(input: string, sessionId?: string): Promise<AgentResponse> {
    try {
      const executor = await this.initializeAgent();
      
      const startTime = Date.now();
      const result = await executor.invoke(
        { input },
        {
          configurable: {
            sessionId: sessionId || `${this.userId}-${Date.now()}`,
          },
          tags: [
            'recruitment-platform',
            'agent-execution',
            `tenant:${this.tenantId}`,
            `user:${this.userId}`,
          ],
        }
      );
      
      const endTime = Date.now();
      const processingTime = endTime - startTime;

      // Log to LangSmith if available
      if (this.langSmithClient) {
        try {
          await this.langSmithClient.createRun({
            name: this.constructor.name,
            run_type: "chain",
            inputs: { input },
            outputs: result,
            execution_order: 1,
            start_time: startTime,
            end_time: endTime,
            extra: {
              tenantId: this.tenantId,
              userId: this.userId,
              processingTime,
            },
          });
        } catch (langSmithError) {
          console.error("LangSmith logging error:", langSmithError);
          // Continue execution even if logging fails
        }
      }

      return {
        success: true,
        output: result.output,
        intermediate_steps: result.intermediateSteps,
        usage: {
          tokensUsed: this.estimateTokenUsage(input, result.output),
          operation: this.constructor.name,
        },
      };
    } catch (error) {
      console.error(`Agent execution error in ${this.constructor.name}:`, error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred",
      };
    }
  }

  protected estimateTokenUsage(input: string, output: string): number {
    // Rough estimation: ~4 characters per token
    const inputTokens = Math.ceil(input.length / 4);
    const outputTokens = Math.ceil(output.length / 4);
    const systemPromptTokens = Math.ceil(this.systemPrompt.length / 4);
    return inputTokens + outputTokens + systemPromptTokens + 100; // Add buffer for tool calls
  }

  abstract getName(): string;
  abstract getDescription(): string;
}
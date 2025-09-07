import { NextRequest } from "next/server";
import { CopilotRuntime, copilotRuntimeNextJSAppRouterEndpoint } from "@copilotkit/runtime";
import { getCurrentUser } from "@/lib/auth";

// Custom agent implementation for CopilotKit
class RecruitmentAgent {
  private tenantId: string;
  private userId: string;

  constructor(tenantId: string, userId: string) {
    this.tenantId = tenantId;
    this.userId = userId;
  }

  async run(messages: any[], options: any) {
    const lastMessage = messages[messages.length - 1];
    console.log('🎯 CopilotKit Agent processing:', lastMessage.content);

    // Check if it's a candidate search request
    if (this.isSearchQuery(lastMessage.content)) {
      return {
        type: 'message',
        content: `I found candidates matching your search. Navigating to the candidates page to show you the results.`,
        actions: [
          {
            type: 'navigate',
            target: '/candidates',
            params: {
              search: this.extractSearchTerms(lastMessage.content).join(' ')
            }
          }
        ]
      };
    }

    return {
      type: 'message',
      content: 'I can help you search for candidates and manage your recruitment pipeline. Try asking me to "find React developers" or "show me frontend engineers".'
    };
  }

  private isSearchQuery(message: string): boolean {
    const searchKeywords = [
      'find', 'search', 'show', 'get', 'candidates', 'developers', 
      'engineers', 'skills', 'experience', 'location'
    ];
    
    const lowerMessage = message.toLowerCase();
    return searchKeywords.some(keyword => lowerMessage.includes(keyword));
  }

  private extractSearchTerms(query: string): string[] {
    const techSkills = [
      'react', 'angular', 'vue', 'javascript', 'typescript', 'node.js', 'python',
      'java', 'go', 'rust', 'docker', 'kubernetes', 'aws', 'azure', 'gcp'
    ];
    
    const roleKeywords = [
      'developer', 'engineer', 'architect', 'manager', 'lead', 'senior',
      'junior', 'frontend', 'backend', 'fullstack', 'devops'
    ];
    
    const lowerQuery = query.toLowerCase();
    const terms: string[] = [];
    
    // Extract tech skills
    techSkills.forEach(skill => {
      if (lowerQuery.includes(skill)) {
        terms.push(skill);
      }
    });
    
    // Extract role keywords
    roleKeywords.forEach(role => {
      if (lowerQuery.includes(role)) {
        terms.push(role);
      }
    });
    
    // If no specific terms found, use key words from query
    if (terms.length === 0) {
      const words = query.split(' ').filter(word => word.length > 3);
      terms.push(...words);
    }
    
    return terms;
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Create agent instance for this user/tenant
    const recruitmentAgent = new RecruitmentAgent(user.tenantId, user.id);

    // Create CopilotKit runtime
    const runtime = new CopilotRuntime({
      agents: {
        recruitment: recruitmentAgent
      }
    });

    // Handle the request using CopilotKit's endpoint handler
    return copilotRuntimeNextJSAppRouterEndpoint(runtime, req);

  } catch (error) {
    console.error("CopilotKit runtime error:", error);
    return new Response(JSON.stringify({ 
      error: "Runtime processing failed" 
    }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

export const maxDuration = 300;
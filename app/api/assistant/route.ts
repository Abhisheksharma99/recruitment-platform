import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

/**
 * Simple AI Assistant API - Replaces CopilotKit (removed for security)
 * Provides candidate search assistance without vulnerable dependencies
 */

interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface AssistantRequest {
  messages: AssistantMessage[];
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { messages }: AssistantRequest = await req.json();

    if (!messages || messages.length === 0) {
      return NextResponse.json({
        error: "No messages provided"
      }, { status: 400 });
    }

    const lastMessage = messages[messages.length - 1];

    // Simple intent detection for candidate search
    const response = processUserQuery(lastMessage.content, user.tenantId);

    return NextResponse.json({
      message: {
        role: 'assistant',
        content: response.content
      },
      actions: response.actions
    });

  } catch (error) {
    console.error("Assistant error:", error);
    return NextResponse.json({
      error: "Failed to process request"
    }, { status: 500 });
  }
}

function processUserQuery(query: string, tenantId: string) {
  const lowerQuery = query.toLowerCase();

  // Check if it's a candidate search query
  const searchKeywords = [
    'find', 'search', 'show', 'get', 'candidates', 'developers',
    'engineers', 'skills', 'experience', 'location'
  ];

  const isSearchQuery = searchKeywords.some(keyword => lowerQuery.includes(keyword));

  if (isSearchQuery) {
    const searchTerms = extractSearchTerms(query);

    return {
      content: `I found candidates matching your search. Navigating to the candidates page to show you the results for: ${searchTerms.join(', ')}`,
      actions: [
        {
          type: 'navigate',
          target: '/recruiter/candidates',
          params: {
            search: searchTerms.join(' ')
          }
        }
      ]
    };
  }

  // Default helpful response
  return {
    content: `I can help you search for candidates and manage your recruitment pipeline. Try asking me to:
- "Find React developers"
- "Show me frontend engineers"
- "Search for candidates with Python skills"
- "Get senior developers in San Francisco"`,
    actions: []
  };
}

function extractSearchTerms(query: string): string[] {
  const techSkills = [
    'react', 'angular', 'vue', 'javascript', 'typescript', 'node.js', 'python',
    'java', 'go', 'rust', 'docker', 'kubernetes', 'aws', 'azure', 'gcp',
    'c++', 'c#', 'ruby', 'php', 'swift', 'kotlin', 'scala', 'elixir'
  ];

  const roleKeywords = [
    'developer', 'engineer', 'architect', 'manager', 'lead', 'senior',
    'junior', 'frontend', 'backend', 'fullstack', 'devops', 'sre',
    'designer', 'product', 'data', 'ml', 'ai', 'qa', 'tester'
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
    const words = query
      .split(' ')
      .filter(word => word.length > 3 && !['find', 'search', 'show', 'with'].includes(word.toLowerCase()));
    terms.push(...words.slice(0, 5)); // Limit to 5 terms
  }

  return terms;
}

export const maxDuration = 30;

import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { CandidateAgent, AGUIEvent } from "@/lib/agents/ag-ui/candidate-agent";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const { message } = await req.json();
    
    if (!message) {
      return new Response(JSON.stringify({ error: "Message is required" }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    console.log('🤖 AG-UI Agent processing:', message);

    // Create SSE stream
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        
        try {
          const agent = new CandidateAgent(user.tenantId, user.id);
          
          // Process message and stream events
          for await (const event of agent.processMessage(message)) {
            console.log('📡 Streaming event:', event.type, event.id);
            
            const eventData = `data: ${JSON.stringify(event)}\n\n`;
            controller.enqueue(encoder.encode(eventData));
          }
          
          console.log('✅ Stream completed');
          controller.close();
          
        } catch (error) {
          console.error('❌ Stream error:', error);
          
          const errorEvent: AGUIEvent = {
            id: `error-${Date.now()}`,
            type: 'TEXT_MESSAGE_CONTENT',
            timestamp: new Date().toISOString(),
            content: 'Sorry, I encountered an error processing your request.'
          };
          
          const eventData = `data: ${JSON.stringify(errorEvent)}\n\n`;
          controller.enqueue(encoder.encode(eventData));
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });

  } catch (error) {
    console.error("Agent stream error:", error);
    return new Response(JSON.stringify({ 
      error: "Agent processing failed" 
    }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

export const maxDuration = 300;
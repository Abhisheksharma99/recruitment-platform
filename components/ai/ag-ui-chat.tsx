"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Loader2, Bot, User, Send, ExternalLink, Users, Search } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  uiActions?: UIAction[];
  isStreaming?: boolean;
}

interface UIAction {
  type: 'NAVIGATE' | 'SHOW_CANDIDATES' | 'UPDATE_FILTERS';
  payload: any;
}

interface CandidateResult {
  id: string;
  name: string;
  skills: string[];
  experience: number;
  location: string;
}

export function AGUIChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentStreamingId, setCurrentStreamingId] = useState<string | null>(null);
  const [candidateResults, setCandidateResults] = useState<CandidateResult[]>([]);
  
  const { toast } = useToast();
  const router = useRouter();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    // Add welcome message
    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      role: 'system',
      content: `Welcome to the AG-UI Recruitment Agent! I can help you:

• **Find Candidates**: Search by skills, experience, or location
• **Navigate to Results**: Automatically show candidates in the UI
• **Filter and Display**: Apply smart filters based on your queries

Try asking:
- "Find React developers"
- "Show me frontend engineers in San Francisco"
- "Get candidates with 5+ years experience"

What can I help you find today?`,
      timestamp: new Date(),
    };
    
    setMessages([welcomeMessage]);
  }, []);

  const sendMessage = async () => {
    const content = input.trim();
    if (!content || isStreaming) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsStreaming(true);

    try {
      // Close existing event source
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }

      console.log('🚀 Starting AG-UI stream for:', content);

      // Start SSE stream
      const response = await fetch('/api/agent-stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: content }),
      });

      if (!response.ok) {
        throw new Error('Failed to start agent stream');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No response stream available');
      }

      let currentMessage = '';
      let streamingMessageId = `assistant-${Date.now()}`;
      setCurrentStreamingId(streamingMessageId);

      // Add initial streaming message
      setMessages(prev => [...prev, {
        id: streamingMessageId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        isStreaming: true
      }]);

      while (true) {
        const { done, value } = await reader.read();
        
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const eventData = JSON.parse(line.substring(6));
              console.log('📡 Received AG-UI event:', eventData);
              
              await handleAGUIEvent(eventData, streamingMessageId);
              
            } catch (parseError) {
              console.warn('Failed to parse SSE data:', parseError);
            }
          }
        }
      }

    } catch (error) {
      console.error('❌ Stream error:', error);
      
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Sorry, I encountered an error processing your request.',
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, errorMessage]);
      
      toast({
        title: "Stream Error",
        description: "Failed to process your message",
        variant: "destructive",
      });
    } finally {
      setIsStreaming(false);
      setCurrentStreamingId(null);
    }
  };

  const handleAGUIEvent = async (event: any, messageId: string) => {
    switch (event.type) {
      case 'TEXT_MESSAGE_CONTENT':
        // Update streaming message content
        setMessages(prev => prev.map(msg => 
          msg.id === messageId 
            ? { ...msg, content: event.content, isStreaming: false }
            : msg
        ));
        break;

      case 'TOOL_CALL_START':
        // Show tool loading state
        setMessages(prev => prev.map(msg => 
          msg.id === messageId 
            ? { ...msg, content: `🔧 Using ${event.tool}...` }
            : msg
        ));
        break;

      case 'TOOL_CALL_RESULT':
        // Process tool results
        if (event.tool === 'candidate_search' && event.content) {
          try {
            const results = JSON.parse(event.content);
            setCandidateResults(results.candidates || []);
            
            setMessages(prev => prev.map(msg => 
              msg.id === messageId 
                ? { 
                    ...msg, 
                    content: `Found ${results.totalCount} candidates. Processing results...` 
                  }
                : msg
            ));
          } catch (e) {
            console.error('Failed to parse tool results:', e);
          }
        }
        break;

      case 'UI_ACTION':
        // Execute UI actions
        console.log('🎯 Executing UI Action:', event.action);
        
        if (event.action.type === 'SHOW_CANDIDATES') {
          const { payload } = event.action;
          
          // Store candidates for display
          setCandidateResults(payload.candidates || []);
          
          // Navigate to candidates page
          const searchParams = new URLSearchParams();
          if (payload.searchQuery) {
            searchParams.set('search', payload.searchQuery);
          }
          
          const candidatesUrl = `/candidates${searchParams.toString() ? '?' + searchParams.toString() : ''}`;
          
          toast({
            title: "🤖 Agent Action",
            description: `Navigating to candidates page with ${payload.totalCount} results`,
          });
          
          // Update message to show navigation
          setMessages(prev => prev.map(msg => 
            msg.id === messageId 
              ? { 
                  ...msg, 
                  uiActions: [{
                    type: 'SHOW_CANDIDATES',
                    payload: payload
                  }]
                }
              : msg
          ));
          
          // Navigate after a short delay
          setTimeout(() => {
            router.push(candidatesUrl);
          }, 1000);
        }
        break;

      case 'RUN_FINISHED':
        // Mark streaming as complete
        setMessages(prev => prev.map(msg => 
          msg.id === messageId 
            ? { ...msg, isStreaming: false }
            : msg
        ));
        break;
    }
  };

  const quickActions = [
    "Find React developers",
    "Show me frontend engineers",
    "Get candidates with Python skills",
    "Find senior developers in San Francisco",
  ];

  return (
    <Card className="flex flex-col h-[700px]">
      <CardHeader className="shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              AG-UI Recruitment Agent
            </CardTitle>
            <CardDescription>
              AI agent with real-time UI actions and candidate search
            </CardDescription>
          </div>
          
          <div className="flex items-center gap-2">
            <Badge variant={isStreaming ? "default" : "secondary"}>
              {isStreaming ? "Streaming..." : "Ready"}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col min-h-0">
        <ScrollArea className="flex-1 pr-4">
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`flex gap-2 max-w-[80%] ${
                    message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarFallback>
                      {message.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                    </AvatarFallback>
                  </Avatar>
                  
                  <div
                    className={`rounded-lg p-3 ${
                      message.role === 'user'
                        ? 'bg-primary text-primary-foreground ml-2'
                        : 'bg-muted mr-2'
                    }`}
                  >
                    <div className="prose prose-sm max-w-none dark:prose-invert">
                      <p className="whitespace-pre-wrap">{message.content}</p>
                    </div>
                    
                    {/* UI Action Indicators */}
                    {message.uiActions && message.uiActions.length > 0 && (
                      <div className="mt-3 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-md border border-blue-200 dark:border-blue-800">
                        {message.uiActions.map((action, idx) => (
                          <div key={idx} className="flex items-center gap-2 text-sm">
                            {action.type === 'SHOW_CANDIDATES' && (
                              <>
                                <Users className="h-3 w-3 text-blue-600" />
                                <span className="text-blue-700 dark:text-blue-300">
                                  Showing {action.payload.totalCount} candidates
                                </span>
                                <ExternalLink className="h-3 w-3 text-blue-600" />
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {/* Streaming indicator */}
                    {message.isStreaming && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>Streaming response...</span>
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-current/20">
                      <span className="text-xs opacity-70">
                        {message.timestamp.toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div ref={messagesEndRef} />
        </ScrollArea>

        {/* Candidate Results Preview */}
        {candidateResults.length > 0 && (
          <div className="mt-4 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
            <div className="flex items-center gap-2 mb-2">
              <Search className="h-4 w-4 text-green-600" />
              <span className="font-medium text-green-700 dark:text-green-300">
                Found {candidateResults.length} candidates
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {candidateResults.slice(0, 4).map((candidate) => (
                <div key={candidate.id} className="text-sm p-2 bg-white dark:bg-gray-800 rounded border">
                  <div className="font-medium">{candidate.name}</div>
                  <div className="text-gray-600 dark:text-gray-400">
                    {candidate.experience} years • {candidate.location}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {candidate.skills.slice(0, 3).map((skill) => (
                      <Badge key={skill} variant="secondary" className="text-xs">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {candidateResults.length > 4 && (
              <div className="text-xs text-gray-500 mt-2">
                And {candidateResults.length - 4} more candidates...
              </div>
            )}
          </div>
        )}

        {/* Quick Actions */}
        <div className="mt-4 space-y-2">
          <div className="text-sm font-medium">Quick Actions:</div>
          <div className="flex flex-wrap gap-2">
            {quickActions.map((action, index) => (
              <Button
                key={index}
                variant="outline"
                size="sm"
                onClick={() => {
                  setInput(action);
                  setTimeout(() => sendMessage(), 100);
                }}
                disabled={isStreaming}
                className="text-xs"
              >
                {action}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>

      <CardContent className="shrink-0">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me to find candidates..."
            onKeyPress={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            disabled={isStreaming}
            className="flex-1"
          />
          <Button
            onClick={sendMessage}
            disabled={isStreaming || !input.trim()}
            size="sm"
          >
            {isStreaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
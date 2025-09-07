"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarIcon } from "@/components/ui/avatar";
import { Loader2, Bot, User, Upload, Send, FileText, ExternalLink } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { AIChatMarkdown } from "@/components/ui/markdown-renderer";

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  agent?: string;
  tokensUsed?: number;
  error?: boolean;
  navigationAction?: {
    type: 'NAVIGATE' | 'SHOW_SEARCH_RESULTS' | 'UPDATE_FILTERS' | 'SHOW_CANDIDATE_DETAIL';
    route?: string;
    searchQuery?: string;
    filters?: Record<string, any>;
    candidateId?: string;
    metadata?: Record<string, any>;
  };
}

interface AgentCapability {
  name: string;
  description: string;
}

interface TokenInfo {
  remainingTokens: number;
  usedThisMonth: number;
  monthlyLimit: number;
}

export function AgentChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState(`session-${Date.now()}`);
  const [selectedAgent, setSelectedAgent] = useState<string>("auto");
  const [capabilities, setCapabilities] = useState<AgentCapability[]>([]);
  const [availableAgents, setAvailableAgents] = useState<string[]>([]);
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);
  const [file, setFile] = useState<File | null>(null);
  
  const { toast } = useToast();
  const router = useRouter();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    loadAgentInfo();
    
    // Add welcome message
    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      role: 'system',
      content: `Welcome to the AI Agent Chat! I can help you with:
      
• **Finding Candidates**: Search for candidates by skills, experience, location, or job requirements
• **Processing Resumes**: Upload and parse resume files to automatically create candidate profiles
• **Matching**: Find the best candidates for specific job openings

Ask me anything like:
- "Find candidates with React and Node.js experience"
- "Show me frontend developers in San Francisco"
- "Process this resume file" (with file upload)

How can I help you today?`,
      timestamp: new Date(),
      agent: 'system'
    };
    
    setMessages([welcomeMessage]);
  }, []);

  const loadAgentInfo = async () => {
    try {
      const response = await fetch('/api/ai/agent-chat', {
        method: 'GET',
      });
      
      if (response.ok) {
        const data = await response.json();
        setCapabilities(data.capabilities || []);
        setAvailableAgents(data.availableAgents || []);
        setTokenInfo(data.tokenInfo);
      }
    } catch (error) {
      console.error('Error loading agent info:', error);
    }
  };

  const extractSearchTermsFromInput = (input: string): string[] => {
    const lowerInput = input.toLowerCase();
    const terms = [];
    
    // Extract tech skills
    const techSkills = ['react', 'angular', 'vue', 'javascript', 'typescript', 'python', 'java', 'node.js', 'go', 'rust'];
    for (const skill of techSkills) {
      if (lowerInput.includes(skill)) {
        terms.push(skill);
      }
    }
    
    // Extract roles
    const roles = ['developer', 'engineer', 'architect', 'manager', 'lead', 'senior', 'junior', 'frontend', 'backend', 'fullstack', 'devops'];
    for (const role of roles) {
      if (lowerInput.includes(role)) {
        terms.push(role);
      }
    }
    
    return terms;
  };

  const executeUIActions = async (uiActions: any[]) => {
    console.log('🚀 Starting UI Action Execution:', uiActions);
    
    for (const action of uiActions) {
      const { type, route, searchQuery, filters, candidateId, metadata } = action.action;
      
      try {
        console.log(`🎯 Executing action: ${type}`, { searchQuery, filters, route, candidateId });
        
        switch (type) {
          case 'SHOW_SEARCH_RESULTS':
            // Store agent navigation data with results
            const agentData = {
              fromAgent: true,
              searchQuery,
              filters: filters || {},
              metadata: metadata || {},
              timestamp: new Date().toISOString()
            };
            
            // Store in sessionStorage for the candidates page to pick up
            sessionStorage.setItem('agentNavigation', JSON.stringify(agentData));
            console.log('💾 Stored agent data:', agentData);
            
            // Build URL with search parameters  
            const searchParams = new URLSearchParams();
            if (searchQuery) searchParams.set('search', searchQuery);
            if (filters) {
              Object.entries(filters).forEach(([key, value]) => {
                if (value !== undefined && value !== null && key !== 'skills') {
                  searchParams.set(key, String(value));
                }
              });
              // Handle skills array specially
              if (filters.skills && Array.isArray(filters.skills) && filters.skills.length > 0) {
                searchParams.set('skills', filters.skills[0]);
              }
            }
            
            const candidatesUrl = `/candidates${searchParams.toString() ? '?' + searchParams.toString() : ''}`;
            console.log('🔗 Navigating to:', candidatesUrl);
            
            // Show immediate feedback
            toast({
              title: "🤖 Agent Navigation",
              description: `Navigating to candidates with search: "${searchQuery}"`,
            });
            
            // Navigate immediately
            router.push(candidatesUrl);
            break;
            
          case 'SHOW_CANDIDATE_DETAIL':
            if (candidateId) {
              console.log('👤 Navigating to candidate:', candidateId);
              router.push(`/candidates/${candidateId}`);
              
              toast({
                title: "🤖 Agent Navigation", 
                description: `Showing candidate details`,
              });
            }
            break;
            
          case 'NAVIGATE':
            if (route) {
              console.log('🧭 General navigation to:', route);
              router.push(route);
              
              toast({
                title: "🤖 Agent Navigation",
                description: `Navigating to ${route}`,
              });
            }
            break;
            
          case 'UPDATE_FILTERS':
            console.log('🔧 Updating filters:', filters);
            // For filter updates, emit a custom event that the candidates page can listen to
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('updateCandidateFilters', {
                detail: { filters }
              }));
              
              toast({
                title: "🤖 Agent Action",
                description: "Updated search filters",
              });
            }
            break;
            
          default:
            console.warn('⚠️ Unknown action type:', type);
        }
        
        console.log(`✅ Action ${type} completed successfully`);
        
      } catch (error) {
        console.error(`❌ Error executing UI action ${type}:`, error);
        throw error; // Re-throw to be caught by caller
      }
    }
    
    console.log('🎉 All UI actions completed');
  };

  const sendMessage = async (messageContent?: string) => {
    const content = messageContent || input.trim();
    if (!content && !file) return;

    if (tokenInfo && tokenInfo.remainingTokens <= 0) {
      toast({
        title: "No tokens remaining",
        description: "You've reached your monthly AI usage limit. Please contact support.",
        variant: "destructive",
      });
      return;
    }

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: file ? `${content}\n[Attached: ${file.name}]` : content,
      timestamp: new Date(),
    };

    setMessages(prev => {
      console.log('📝 Adding user message:', userMessage.content);
      return [...prev, userMessage];
    });
    setInput("");
    setIsLoading(true);

    // Create placeholder assistant message for streaming
    const assistantMessageId = `assistant-${Date.now()}`;
    const assistantMessage: ChatMessage = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
    };

    setMessages(prev => {
      console.log('🤖 Adding assistant placeholder, total messages:', prev.length + 1);
      return [...prev, assistantMessage];
    });

    try {
      if (file) {
        console.log('📎 Using regular API for file upload');
        // Handle file upload with regular API (returns JSON, not streaming)
        const formData = new FormData();
        formData.append('message', content);
        formData.append('file', file);
        formData.append('sessionId', sessionId);
        if (selectedAgent !== 'auto') {
          formData.append('agentType', selectedAgent);
        }

        const response = await fetch('/api/ai/agent-chat', {
          method: 'POST',
          body: formData,
        });
        
        const data = await response.json();
        
        // Update the assistant message with the complete response
        setMessages(prev => prev.map(msg => 
          msg.id === assistantMessageId 
            ? { ...msg, content: data.message, tokensUsed: data.tokensUsed }
            : msg
        ));
        
        setFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        // Use streaming for regular messages
        console.log('🚀 STREAMING: Starting streaming request for:', content);
        
        const response = await fetch('/api/ai/agent-chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: content,
            sessionId,
            agentType: selectedAgent !== 'auto' ? selectedAgent : undefined,
          }),
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();

        if (!reader) {
          throw new Error('No reader available');
        }

        let isComplete = false;
        
        while (!isComplete) {
          const { done, value } = await reader.read();
          
          if (done) {
            isComplete = true;
            break;
          }

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const eventData = JSON.parse(line.slice(6));
                console.log('📡 STREAMING EVENT:', eventData);

                switch (eventData.type) {
                  case 'TYPING_START':
                    // Show typing indicator
                    setMessages(prev => prev.map(msg => 
                      msg.id === assistantMessageId 
                        ? { ...msg, content: eventData.content || '🤖 Thinking...' }
                        : msg
                    ));
                    break;
                    
                  case 'TEXT_CONTENT':
                    // Update message content with streaming text
                    setMessages(prev => prev.map(msg => 
                      msg.id === assistantMessageId 
                        ? { ...msg, content: eventData.content }
                        : msg
                    ));
                    
                    if (eventData.isComplete) {
                      console.log('✅ Text streaming complete');
                    }
                    break;
                    
                  case 'NAVIGATION':
                    if (eventData.action?.type === 'FORCE_NAVIGATE') {
                      console.log('🎯 FORCE NAVIGATION from streaming!');
                      
                      const { route, searchQuery, filters } = eventData.action;
                      const searchParams = new URLSearchParams();
                      
                      if (searchQuery) {
                        searchParams.set('search', searchQuery);
                      }
                      
                      if (filters?.skills?.length > 0) {
                        searchParams.set('skills', filters.skills[0]);
                      }
                      
                      const candidatesUrl = `${route}${searchParams.toString() ? '?' + searchParams.toString() : ''}`;
                      console.log('🚀 STREAMING NAVIGATION TO:', candidatesUrl);
                      
                      toast({
                        title: "🤖 Found Results!",
                        description: `Navigating to candidates page...`,
                      });
                      
                      // FORCE NAVIGATION NOW
                      setTimeout(() => {
                        router.push(candidatesUrl);
                      }, 1500);
                    }
                    break;
                    
                  case 'COMPLETE':
                    // Update final message with metadata
                    setMessages(prev => prev.map(msg => 
                      msg.id === assistantMessageId 
                        ? { ...msg, tokensUsed: eventData.tokensUsed }
                        : msg
                    ));
                    isComplete = true;
                    console.log('✅ Streaming complete');
                    break;
                    
                  case 'ERROR':
                    // Show error message
                    setMessages(prev => prev.map(msg => 
                      msg.id === assistantMessageId 
                        ? { ...msg, content: eventData.content, error: true }
                        : msg
                    ));
                    isComplete = true;
                    break;
                }
              } catch (parseError) {
                console.error('Error parsing streaming data:', parseError);
              }
            }
          }
        }
      }
      
    } catch (error) {
      console.error('Error in streaming:', error);
      
      // Keep user message and just update assistant message with error
      setMessages(prev => prev.map(msg => 
        msg.id === assistantMessageId 
          ? { 
              ...msg, 
              content: 'Sorry, I encountered a network error. Please try again.',
              error: true 
            }
          : msg
      ));
      
      toast({
        title: "Network Error",
        description: "Please check your connection and try again",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      // Validate file type
      const allowedTypes = ['.pdf', '.docx', '.doc', '.txt'];
      const fileExtension = selectedFile.name.toLowerCase().substring(selectedFile.name.lastIndexOf('.'));
      
      if (!allowedTypes.includes(fileExtension)) {
        toast({
          title: "Invalid file type",
          description: "Please upload a PDF, DOCX, DOC, or TXT file",
          variant: "destructive",
        });
        event.target.value = '';
        return;
      }

      // Validate file size (10MB limit)
      if (selectedFile.size > 10 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please upload a file smaller than 10MB",
          variant: "destructive",
        });
        event.target.value = '';
        return;
      }

      setFile(selectedFile);
      setInput("Please process this resume file and add the candidate to the database.");
    }
  };

  const quickActions = [
    "Find candidates with React experience",
    "Show me all frontend developers", 
    "Find candidates for Senior Software Engineer role",
    "Show me recent applications",
  ];

  return (
    <Card className="flex flex-col h-[700px]">
      <CardHeader className="shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              AI Recruitment Agent
            </CardTitle>
            <CardDescription>
              Chat with AI to find candidates, process resumes, and manage recruitment tasks
            </CardDescription>
          </div>
          
          <div className="flex items-center gap-4">
            {tokenInfo && (
              <div className="text-sm text-muted-foreground">
                <Badge variant={tokenInfo.remainingTokens > 1000 ? "default" : "destructive"}>
                  {tokenInfo.remainingTokens.toLocaleString()} tokens left
                </Badge>
              </div>
            )}
            
            <Select value={selectedAgent} onValueChange={setSelectedAgent}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select agent" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto-detect</SelectItem>
                {availableAgents.map(agent => (
                  <SelectItem key={agent} value={agent}>
                    {agent.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
                        : message.error
                        ? 'bg-destructive/10 text-destructive mr-2'
                        : 'bg-muted mr-2'
                    }`}
                  >
                    <AIChatMarkdown content={message.content} />
                    
                    {/* Navigation Action Indicator */}
                    {message.navigationAction && (
                      <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-md border border-blue-200 dark:border-blue-800">
                        <div className="flex items-center gap-2 text-sm text-blue-700 dark:text-blue-300">
                          <ExternalLink className="h-3 w-3" />
                          <span>
                            {message.navigationAction.type === 'NAVIGATE' && 'Navigating to page...'}
                            {message.navigationAction.type === 'SHOW_SEARCH_RESULTS' && 'Displaying search results...'}
                            {message.navigationAction.type === 'UPDATE_FILTERS' && 'Updating page filters...'}
                          </span>
                        </div>
                        {message.navigationAction.searchQuery && (
                          <div className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                            Search: "{message.navigationAction.searchQuery}"
                          </div>
                        )}
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-current/20">
                      <span className="text-xs opacity-70">
                        {message.timestamp.toLocaleTimeString()}
                        {message.agent && ` • ${message.agent}`}
                      </span>
                      
                      <div className="flex items-center gap-2">
                        {message.navigationAction && (
                          <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                            <ExternalLink className="h-2 w-2 mr-1" />
                            Navigation
                          </Badge>
                        )}
                        {message.tokensUsed && (
                          <Badge variant="outline" className="text-xs">
                            {message.tokensUsed} tokens
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            
            {isLoading && (
              <div className="flex gap-3 justify-start">
                <div className="flex gap-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>
                      <Bot className="h-4 w-4" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="bg-muted rounded-lg p-3 mr-2">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Processing...</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div ref={messagesEndRef} />
        </ScrollArea>

        {/* Quick Actions */}
        <div className="mt-4 space-y-2">
          <div className="text-sm font-medium">Quick Actions:</div>
          <div className="flex flex-wrap gap-2">
            {quickActions.map((action, index) => (
              <Button
                key={index}
                variant="outline"
                size="sm"
                onClick={() => sendMessage(action)}
                disabled={isLoading}
                className="text-xs"
              >
                {action}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>

      <CardFooter className="shrink-0">
        <div className="flex flex-col w-full gap-2">
          {/* File Upload */}
          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,.docx,.doc,.txt"
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
            >
              <Upload className="h-4 w-4 mr-2" />
              Upload Resume
            </Button>
            
            {file && (
              <Badge variant="secondary" className="flex items-center gap-1">
                <FileText className="h-3 w-3" />
                {file.name}
                <button
                  onClick={() => {
                    setFile(null);
                    if (fileInputRef.current) {
                      fileInputRef.current.value = '';
                    }
                  }}
                  className="ml-1 text-xs hover:text-destructive"
                >
                  ×
                </button>
              </Badge>
            )}
          </div>
          
          {/* Message Input */}
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your message..."
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              disabled={isLoading}
              className="flex-1"
            />
            <Button
              onClick={() => sendMessage()}
              disabled={isLoading || (!input.trim() && !file)}
              size="sm"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </CardFooter>
    </Card>
  );
}
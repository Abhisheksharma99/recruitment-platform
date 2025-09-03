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

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  agent?: string;
  tokensUsed?: number;
  error?: boolean;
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

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      let response;
      
      if (file) {
        // Send with file
        const formData = new FormData();
        formData.append('message', content);
        formData.append('file', file);
        formData.append('sessionId', sessionId);
        if (selectedAgent !== 'auto') {
          formData.append('agentType', selectedAgent);
        }

        response = await fetch('/api/ai/agent-chat', {
          method: 'POST',
          body: formData,
        });
        
        setFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        // Send regular message
        response = await fetch('/api/ai/agent-chat', {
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
      }

      const data = await response.json();

      if (data.success) {
        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: data.message,
          timestamp: new Date(),
          tokensUsed: data.tokensUsed,
        };

        setMessages(prev => [...prev, assistantMessage]);
        
        // Update token info
        if (tokenInfo && data.tokensUsed) {
          setTokenInfo({
            ...tokenInfo,
            remainingTokens: tokenInfo.remainingTokens - data.tokensUsed,
            usedThisMonth: tokenInfo.usedThisMonth + data.tokensUsed,
          });
        }
      } else {
        const errorMessage: ChatMessage = {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: data.error || 'Sorry, I encountered an error processing your request.',
          timestamp: new Date(),
          error: true,
        };

        setMessages(prev => [...prev, errorMessage]);
        
        toast({
          title: "Error",
          description: data.error || "Failed to process your message",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error sending message:', error);
      
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Sorry, I encountered a network error. Please try again.',
        timestamp: new Date(),
        error: true,
      };

      setMessages(prev => [...prev, errorMessage]);
      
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
                    <div className="whitespace-pre-wrap">{message.content}</div>
                    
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
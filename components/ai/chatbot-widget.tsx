"use client";

import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  Bot, 
  User, 
  Upload, 
  Send, 
  FileText, 
  X, 
  MessageCircle, 
  Minimize2,
  Maximize2,
  Loader2 
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { motion, AnimatePresence } from "framer-motion";

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  agent?: string;
  tokensUsed?: number;
  error?: boolean;
}

interface TokenInfo {
  remainingTokens: number;
  usedThisMonth: number;
  monthlyLimit: number;
}

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState(`session-${Date.now()}`);
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [hasNewMessage, setHasNewMessage] = useState(false);
  
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      initializeChat();
    }
  }, [isOpen]);

  const initializeChat = async () => {
    // Load token info
    try {
      const response = await fetch('/api/ai/agent-chat', {
        method: 'GET',
      });
      
      if (response.ok) {
        const data = await response.json();
        setTokenInfo(data.tokenInfo);
      }
    } catch (error) {
      console.error('Error loading agent info:', error);
    }

    // Add welcome message
    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      role: 'system',
      content: `👋 Hi! I'm your AI Recruitment Assistant. I can help you with:

• **Find Candidates**: "Find React developers with 5+ years experience"
• **Process Resumes**: Upload a resume file and I'll add the candidate
• **Match Jobs**: "Who would be good for Senior Developer role?"

What can I help you with today?`,
      timestamp: new Date(),
      agent: 'system'
    };
    
    setMessages([welcomeMessage]);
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
          agent: data.agent,
          tokensUsed: data.tokensUsed,
        };

        setMessages(prev => [...prev, assistantMessage]);
        
        // Show notification if chat is minimized or closed
        if (!isOpen || isMinimized) {
          setHasNewMessage(true);
        }
        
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

  const openChat = () => {
    setIsOpen(true);
    setIsMinimized(false);
    setHasNewMessage(false);
  };

  const closeChat = () => {
    setIsOpen(false);
    setIsMinimized(false);
  };

  const toggleMinimize = () => {
    setIsMinimized(!isMinimized);
    if (isMinimized) {
      setHasNewMessage(false);
    }
  };

  const quickActions = [
    "Find React developers",
    "Show me all candidates", 
    "Process a resume",
    "Find frontend developers",
  ];

  return (
    <>
      {/* Chat Widget */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            transition={{ duration: 0.2 }}
            className={`fixed z-50 ${
              isMinimized 
                ? 'bottom-20 right-4 w-80 h-16' 
                : 'bottom-20 right-4 w-96 h-[500px]'
            }`}
          >
            <Card className="w-full h-full flex flex-col shadow-2xl border-2">
              <CardHeader className="shrink-0 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Bot className="h-6 w-6 text-primary" />
                      <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
                    </div>
                    <div>
                      <CardTitle className="text-sm">AI Recruitment Assistant</CardTitle>
                      {tokenInfo && (
                        <div className="text-xs text-muted-foreground">
                          {tokenInfo.remainingTokens.toLocaleString()} tokens remaining
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={toggleMinimize}
                      className="p-1 h-6 w-6"
                    >
                      {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={closeChat}
                      className="p-1 h-6 w-6"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              {!isMinimized && (
                <>
                  <CardContent className="flex-1 flex flex-col min-h-0 p-4">
                    <ScrollArea className="flex-1 pr-2">
                      <div className="space-y-4">
                        {messages.map((message) => (
                          <div
                            key={message.id}
                            className={`flex gap-2 ${
                              message.role === 'user' ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            <div
                              className={`flex gap-2 max-w-[85%] ${
                                message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                              }`}
                            >
                              <Avatar className="h-6 w-6 shrink-0">
                                <AvatarFallback className="text-xs">
                                  {message.role === 'user' ? <User className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
                                </AvatarFallback>
                              </Avatar>
                              
                              <div
                                className={`rounded-lg p-2 text-sm ${
                                  message.role === 'user'
                                    ? 'bg-primary text-primary-foreground'
                                    : message.error
                                    ? 'bg-destructive/10 text-destructive'
                                    : 'bg-muted'
                                }`}
                              >
                                <div className="whitespace-pre-wrap">{message.content}</div>
                                
                                {(message.agent || message.tokensUsed) && (
                                  <div className="flex items-center justify-between mt-1 pt-1 border-t border-current/20">
                                    <span className="text-xs opacity-70">
                                      {message.timestamp.toLocaleTimeString()}
                                    </span>
                                    
                                    {message.tokensUsed && (
                                      <Badge variant="outline" className="text-xs h-4">
                                        {message.tokensUsed}t
                                      </Badge>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                        
                        {isLoading && (
                          <div className="flex gap-2 justify-start">
                            <div className="flex gap-2">
                              <Avatar className="h-6 w-6">
                                <AvatarFallback className="text-xs">
                                  <Bot className="h-3 w-3" />
                                </AvatarFallback>
                              </Avatar>
                              <div className="bg-muted rounded-lg p-2">
                                <div className="flex items-center gap-2">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  <span className="text-sm">Thinking...</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                      <div ref={messagesEndRef} />
                    </ScrollArea>

                    {/* Quick Actions */}
                    <div className="mt-2 space-y-1">
                      <div className="text-xs font-medium">Quick Actions:</div>
                      <div className="flex flex-wrap gap-1">
                        {quickActions.map((action, index) => (
                          <Button
                            key={index}
                            variant="outline"
                            size="sm"
                            onClick={() => sendMessage(action)}
                            disabled={isLoading}
                            className="text-xs h-6 px-2"
                          >
                            {action}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </CardContent>

                  <CardFooter className="shrink-0 p-4 pt-0">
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
                          className="h-8 px-2"
                        >
                          <Upload className="h-3 w-3 mr-1" />
                          Resume
                        </Button>
                        
                        {file && (
                          <Badge variant="secondary" className="flex items-center gap-1 text-xs h-6">
                            <FileText className="h-2 w-2" />
                            {file.name.length > 15 ? file.name.substring(0, 15) + '...' : file.name}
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
                          placeholder="Ask me anything..."
                          onKeyPress={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              sendMessage();
                            }
                          }}
                          disabled={isLoading}
                          className="flex-1 h-8 text-sm"
                        />
                        <Button
                          onClick={() => sendMessage()}
                          disabled={isLoading || (!input.trim() && !file)}
                          size="sm"
                          className="h-8 w-8 p-0"
                        >
                          {isLoading ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Send className="h-3 w-3" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardFooter>
                </>
              )}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat Button */}
      {!isOpen && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.5 }}
          className="fixed bottom-4 right-4 z-50"
        >
          <Button
            onClick={openChat}
            size="lg"
            className="h-14 w-14 rounded-full shadow-2xl hover:scale-105 transition-transform relative"
          >
            <MessageCircle className="h-6 w-6" />
            {hasNewMessage && (
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-white">
                <div className="w-full h-full bg-red-500 rounded-full animate-pulse"></div>
              </div>
            )}
          </Button>
        </motion.div>
      )}
    </>
  );
}
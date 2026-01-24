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
  Loader2,
  Trash2,
  Sparkles
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { AIChatMarkdown } from "@/components/ui/markdown-renderer";
import { useIsMobile } from "@/components/ui/use-mobile";

// Storage keys for persistence
const CHATBOT_STORAGE_KEY = 'ai-chatbot-session'
const MESSAGES_STORAGE_KEY = 'ai-chatbot-messages'
const WIDGET_STATE_KEY = 'ai-chatbot-widget-state'
const TOKEN_INFO_KEY = 'ai-chatbot-token-info'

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
  const isMobile = useIsMobile()

  // Load persistent state from localStorage
  const [isOpen, setIsOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(WIDGET_STATE_KEY)
      return saved ? JSON.parse(saved).isOpen : false
    }
    return false
  })
  const [isMinimized, setIsMinimized] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(WIDGET_STATE_KEY)
      return saved ? JSON.parse(saved).isMinimized : false
    }
    return false
  })
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(MESSAGES_STORAGE_KEY)
      if (saved) {
        try {
          const parsedMessages = JSON.parse(saved)
          return parsedMessages.map((msg: any) => ({
            ...msg,
            timestamp: new Date(msg.timestamp)
          }))
        } catch (e) {
          console.warn('Failed to parse saved messages:', e)
        }
      }
    }
    return []
  })
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState(() => {
    if (typeof window !== 'undefined') {
      let saved = localStorage.getItem(CHATBOT_STORAGE_KEY)
      if (!saved) {
        saved = `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
        localStorage.setItem(CHATBOT_STORAGE_KEY, saved)
      }
      return saved
    }
    return `session-${Date.now()}`
  })
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(TOKEN_INFO_KEY)
      return saved ? JSON.parse(saved) : null
    }
    return null
  })
  const [file, setFile] = useState<File | null>(null);
  const [hasNewMessage, setHasNewMessage] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persist widget state changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const state = { isOpen, isMinimized }
      localStorage.setItem(WIDGET_STATE_KEY, JSON.stringify(state))
    }
  }, [isOpen, isMinimized])

  // Persist messages changes
  useEffect(() => {
    if (typeof window !== 'undefined' && messages.length > 0) {
      localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages))
    }
  }, [messages])

  // Persist token info changes
  useEffect(() => {
    if (typeof window !== 'undefined' && tokenInfo) {
      localStorage.setItem(TOKEN_INFO_KEY, JSON.stringify(tokenInfo))
    }
  }, [tokenInfo])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen && messages.length === 0 && !isInitialized) {
      initializeChat();
      setIsInitialized(true);
    }
  }, [isOpen, isInitialized, messages.length]);

  // Load token info when widget opens (even if already initialized)
  useEffect(() => {
    if (isOpen) {
      loadTokenInfo();
    }
  }, [isOpen]);

  // Clear chat function
  const clearChat = () => {
    setMessages([])
    setIsInitialized(false)
    if (typeof window !== 'undefined') {
      localStorage.removeItem(MESSAGES_STORAGE_KEY)
    }
    // Re-initialize chat
    if (isOpen) {
      setTimeout(() => {
        initializeChat()
        setIsInitialized(true)
      }, 100)
    }
  }

  const initializeAITokens = async () => {
    try {
      console.log('🔧 Initializing AI tokens database...');
      const response = await fetch('/api/admin/migrate-ai-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (response.ok) {
        console.log('✅ AI tokens database initialized');
      } else {
        console.log('⚠️  AI tokens migration failed or already complete');
      }
    } catch (error) {
      console.log('AI tokens initialization error:', error);
    }
  };

  const loadTokenInfo = async () => {
    try {
      console.log('🔄 Loading token information...');

      // First, ensure the database is initialized
      await initializeAITokens();

      const response = await fetch('/api/ai/agent-chat', {
        method: 'GET',
      });

      if (response.ok) {
        const data = await response.json();
        console.log('💰 Token info loaded:', data.tokenInfo);
        setTokenInfo(data.tokenInfo);

        // Save to localStorage
        if (typeof window !== 'undefined') {
          localStorage.setItem(TOKEN_INFO_KEY, JSON.stringify(data.tokenInfo));
        }
      } else {
        console.error('Failed to load token info:', response.status, await response.text());
      }
    } catch (error) {
      console.error('Error loading token info:', error);
    }
  };

  const initializeChat = async () => {
    // Always load fresh token info when initializing
    await loadTokenInfo();

    // Add welcome message
    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      role: 'system',
      content: `👋 Hi! I'm your AI Recruitment Assistant. I can help you with:

• **Find Candidates**: "Find React developers with 5+ years experience"
• **Process Resumes**: Upload a resume file and I'll add the candidate to your database
• **Match Jobs**: "Who would be good for Senior Developer role?"
• **Skill Analysis**: "What skills are trending in tech?"
• **Interview Prep**: "Generate interview questions for a frontend role"

💡 **Tips**: Be specific with your requests for better results. Upload resumes directly for instant processing!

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

    setMessages(prev => {
      console.log('📝 WIDGET: Adding user message:', userMessage.content);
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
      console.log('🤖 WIDGET: Adding assistant placeholder, total messages:', prev.length + 1);
      return [...prev, assistantMessage];
    });

    try {
      if (file) {
        console.log('📎 WIDGET: Using JSON API for file upload');
        // Handle file upload with JSON response (non-streaming)
        const formData = new FormData();
        formData.append('message', content);
        formData.append('file', file);
        formData.append('sessionId', sessionId);

        const response = await fetch('/api/ai/agent-chat', {
          method: 'POST',
          body: formData,
        });
        
        const data = await response.json();
        
        // Update the assistant message with complete response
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
        console.log('🚀 WIDGET: Starting streaming request for:', content);
        
        // Use streaming for regular messages
        const response = await fetch('/api/ai/agent-chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: content,
            sessionId,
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
                console.log('📡 WIDGET STREAMING:', eventData);

                switch (eventData.type) {
                  case 'TYPING_START':
                    // Show typing indicator
                    setMessages(prev => prev.map(msg => 
                      msg.id === assistantMessageId 
                        ? { ...msg, content: eventData.content || '🤖 Processing...' }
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
                      console.log('✅ WIDGET: Text streaming complete');
                    }
                    break;
                    
                  case 'COMPLETE':
                    // Update final message with metadata
                    setMessages(prev => prev.map(msg => 
                      msg.id === assistantMessageId 
                        ? { ...msg, tokensUsed: eventData.tokensUsed }
                        : msg
                    ));
                    
                    // Update token info
                    if (tokenInfo && eventData.tokensUsed) {
                      setTokenInfo({
                        ...tokenInfo,
                        remainingTokens: tokenInfo.remainingTokens - eventData.tokensUsed,
                        usedThisMonth: tokenInfo.usedThisMonth + eventData.tokensUsed,
                      });
                    }
                    
                    isComplete = true;
                    console.log('✅ WIDGET: Streaming complete');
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
                console.error('WIDGET: Error parsing streaming data:', parseError);
              }
            }
          }
        }
      }
      
      // Show notification if chat is minimized or closed
      if (!isOpen || isMinimized) {
        setHasNewMessage(true);
      }
      
    } catch (error) {
      console.error('WIDGET: Error in streaming:', error);
      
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
              isMobile
                ? isMinimized
                  ? 'bottom-0 left-0 right-0 w-full h-14'
                  : 'inset-x-0 bottom-0 w-full h-[90vh] rounded-t-2xl'
                : isMinimized
                  ? 'bottom-20 right-4 w-80 h-16'
                  : 'bottom-20 right-4 w-[480px] max-w-[calc(100vw-2rem)] h-[700px] max-h-[calc(100vh-6rem)]'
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
                      {tokenInfo ? (
                        <div className="flex items-center gap-2">
                          <div className="text-xs text-muted-foreground">
                            {tokenInfo.remainingTokens.toLocaleString()} tokens left
                          </div>
                          <Badge
                            variant={tokenInfo.remainingTokens <= 1000 ? "destructive" : tokenInfo.remainingTokens <= 5000 ? "secondary" : "outline"}
                            className="text-xs h-4"
                          >
                            {Math.round((tokenInfo.remainingTokens / tokenInfo.monthlyLimit) * 100)}%
                          </Badge>
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground">
                          Loading token info...
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearChat}
                      className="p-1 h-6 w-6"
                      title="Clear chat history"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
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
                                <AIChatMarkdown content={message.content} />
                                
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
                    <div className="mt-2 space-y-2">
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

                      {/* Tips Section */}
                      <div className="bg-muted/50 rounded-lg p-2 space-y-1">
                        <div className="text-xs font-medium flex items-center gap-1">
                          <Sparkles className="h-3 w-3" />
                          Pro Tips:
                        </div>
                        <div className="text-xs text-muted-foreground space-y-1">
                          <div>• Be specific: "Find React developers with 5+ years"</div>
                          <div>• Upload resumes for instant candidate addition</div>
                          <div>• Ask about job matches: "Who fits Senior Dev role?"</div>
                          <div>• Use keywords for better search results</div>
                        </div>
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
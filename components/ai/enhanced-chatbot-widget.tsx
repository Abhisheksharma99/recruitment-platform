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
  Zap,
  AlertTriangle
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { AIChatMarkdown } from "@/components/ui/markdown-renderer";
import { useTokens } from "@/components/tokens/token-provider";

// Storage keys for persistence
const CHATBOT_STORAGE_KEY = 'ai-chatbot-session'
const MESSAGES_STORAGE_KEY = 'ai-chatbot-messages'
const WIDGET_STATE_KEY = 'ai-chatbot-widget-state'

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  agent?: string;
  tokensUsed?: number;
  error?: boolean;
}

export function EnhancedChatbotWidget() {
  const { usage, checkTokens, setShowExhaustionModal, loading: tokenLoading } = useTokens();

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

  const initializeChat = async () => {
    const welcomeMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      content: '👋 Hello! I\'m your AI assistant. I can help you with candidate searches, resume processing, and other recruitment tasks. How can I assist you today?',
      timestamp: new Date(),
      agent: 'system'
    };
    setMessages([welcomeMessage]);
  };

  const handleSendMessage = async (messageText?: string, uploadedFile?: File) => {
    const text = messageText || input.trim();
    const fileToUpload = uploadedFile || file;

    if (!text && !fileToUpload) return;

    // Check token availability before sending
    const estimatedTokens = Math.ceil(text.length / 4);
    const hasTokens = await checkTokens(estimatedTokens);

    if (!hasTokens) {
      toast({
        title: "No tokens remaining",
        description: "Please upgrade your plan or purchase additional tokens to continue using AI features.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    // Add user message
    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: fileToUpload ? `${text}\n\n📎 Uploaded: ${fileToUpload.name}` : text,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setFile(null);

    try {
      const formData = new FormData();
      formData.append('message', text);
      formData.append('sessionId', sessionId);

      if (fileToUpload) {
        formData.append('file', fileToUpload);
      }

      const response = await fetch('/api/ai/agent-chat', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        if (response.status === 402) {
          // Token exhausted
          const errorData = await response.json();

          // Show token exhaustion modal
          setShowExhaustionModal(true);

          const errorMessage: ChatMessage = {
            id: `msg-${Date.now()}`,
            role: 'assistant',
            content: '⚠️ You\'ve exhausted your AI tokens for this month. Please upgrade your plan or purchase additional tokens to continue.',
            timestamp: new Date(),
            error: true
          };
          setMessages(prev => [...prev, errorMessage]);
          return;
        }

        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const contentType = response.headers.get('content-type');

      if (contentType?.includes('text/event-stream')) {
        // Handle streaming response
        await handleStreamingResponse(response);
      } else {
        // Handle regular JSON response
        const data = await response.json();

        if (data.success) {
          const assistantMessage: ChatMessage = {
            id: `msg-${Date.now()}`,
            role: 'assistant',
            content: data.message || 'Task completed successfully!',
            timestamp: new Date(),
            tokensUsed: data.tokensUsed,
            agent: data.agentType
          };
          setMessages(prev => [...prev, assistantMessage]);
        } else {
          throw new Error(data.error || 'Unknown error occurred');
        }
      }

    } catch (error) {
      console.error('Error sending message:', error);

      const errorMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        content: `❌ Sorry, I encountered an error: ${(error as Error).message}`,
        timestamp: new Date(),
        error: true
      };
      setMessages(prev => [...prev, errorMessage]);

      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleStreamingResponse = async (response: Response) => {
    const reader = response.body?.getReader();
    if (!reader) throw new Error('No reader available');

    const decoder = new TextDecoder();
    let assistantMessageId = `msg-${Date.now()}`;
    let hasAddedMessage = false;

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));

              switch (data.type) {
                case 'TEXT_CONTENT':
                  if (!hasAddedMessage) {
                    // Add new assistant message
                    const assistantMessage: ChatMessage = {
                      id: assistantMessageId,
                      role: 'assistant',
                      content: data.content,
                      timestamp: new Date(),
                    };
                    setMessages(prev => [...prev, assistantMessage]);
                    hasAddedMessage = true;
                  } else {
                    // Update existing message
                    setMessages(prev => prev.map(msg =>
                      msg.id === assistantMessageId
                        ? { ...msg, content: data.content }
                        : msg
                    ));
                  }
                  break;

                case 'COMPLETE':
                  // Update final message with metadata
                  setMessages(prev => prev.map(msg =>
                    msg.id === assistantMessageId
                      ? { ...msg, tokensUsed: data.tokensUsed }
                      : msg
                  ));
                  break;

                case 'ERROR':
                  const errorMessage: ChatMessage = {
                    id: assistantMessageId,
                    role: 'assistant',
                    content: `❌ ${data.content}`,
                    timestamp: new Date(),
                    error: true
                  };

                  if (!hasAddedMessage) {
                    setMessages(prev => [...prev, errorMessage]);
                  } else {
                    setMessages(prev => prev.map(msg =>
                      msg.id === assistantMessageId ? errorMessage : msg
                    ));
                  }
                  break;
              }
            } catch (e) {
              console.warn('Failed to parse streaming data:', e);
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = event.target.files?.[0];
    if (uploadedFile) {
      // Check file type
      const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

      if (!allowedTypes.includes(uploadedFile.type)) {
        toast({
          title: "Invalid file type",
          description: "Please upload a PDF or Word document.",
          variant: "destructive",
        });
        return;
      }

      // Check file size (10MB limit)
      if (uploadedFile.size > 10 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please upload a file smaller than 10MB.",
          variant: "destructive",
        });
        return;
      }

      setFile(uploadedFile);
      toast({
        title: "File uploaded",
        description: `${uploadedFile.name} is ready to be processed.`,
      });
    }
  };

  const clearChat = () => {
    setMessages([]);
    setIsInitialized(false);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(MESSAGES_STORAGE_KEY);
    }
    toast({
      title: "Chat cleared",
      description: "All messages have been removed.",
    });
  };

  const formatTokenInfo = () => {
    if (!usage) return null;

    const percentage = (usage.usedThisMonth / (usage.monthlyLimit + usage.customTokens)) * 100;
    const isLow = percentage > 80;

    return (
      <div className={`text-xs flex items-center gap-1 ${isLow ? 'text-orange-500' : 'text-muted-foreground'}`}>
        <Zap className="h-3 w-3" />
        <span>{usage.remainingTokens.toLocaleString()} tokens left</span>
        {isLow && <AlertTriangle className="h-3 w-3" />}
      </div>
    );
  };

  return (
    <>
      {/* Widget Button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="fixed bottom-4 right-4 z-50"
          >
            <Button
              size="lg"
              className="h-14 w-14 rounded-full shadow-lg bg-primary hover:bg-primary/90 relative"
              onClick={() => setIsOpen(true)}
            >
              <MessageCircle className="h-6 w-6" />
              {hasNewMessage && (
                <div className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 rounded-full animate-pulse" />
              )}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat Widget */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="fixed bottom-4 right-4 z-50 w-[480px] h-[600px] shadow-2xl max-h-[calc(100vh-2rem)]"
          >
            <Card className="h-full flex flex-col">
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Bot className="h-5 w-5 text-primary" />
                  AI Assistant
                </CardTitle>
                <div className="flex items-center gap-1">
                  {formatTokenInfo()}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsMinimized(!isMinimized)}
                  >
                    {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsOpen(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>

              {!isMinimized && (
                <>
                  <CardContent className="flex-1 p-0 overflow-hidden">
                    <ScrollArea className="h-full px-4">
                      <div className="space-y-4 py-4 min-h-0">
                        {messages.map((message) => (
                          <div
                            key={message.id}
                            className={`flex gap-3 ${
                              message.role === 'user' ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            {message.role === 'assistant' && (
                              <Avatar className="h-8 w-8">
                                <AvatarFallback>
                                  <Bot className="h-4 w-4" />
                                </AvatarFallback>
                              </Avatar>
                            )}

                            <div
                              className={`max-w-[80%] rounded-lg p-3 ${
                                message.role === 'user'
                                  ? 'bg-primary text-primary-foreground'
                                  : message.error
                                    ? 'bg-red-50 border border-red-200'
                                    : 'bg-muted'
                              }`}
                            >
                              <AIChatMarkdown content={message.content} />

                              {message.tokensUsed && (
                                <div className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                                  <Zap className="h-3 w-3" />
                                  {message.tokensUsed} tokens
                                </div>
                              )}
                            </div>

                            {message.role === 'user' && (
                              <Avatar className="h-8 w-8">
                                <AvatarFallback>
                                  <User className="h-4 w-4" />
                                </AvatarFallback>
                              </Avatar>
                            )}
                          </div>
                        ))}

                        {isLoading && (
                          <div className="flex gap-3 justify-start">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback>
                                <Bot className="h-4 w-4" />
                              </AvatarFallback>
                            </Avatar>
                            <div className="bg-muted rounded-lg p-3">
                              <div className="flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span className="text-sm">AI is thinking...</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                      <div ref={messagesEndRef} />
                    </ScrollArea>
                  </CardContent>

                  <CardFooter className="flex-col gap-2 p-4 bg-background border-t shrink-0">
                    {file && (
                      <div className="w-full flex items-center gap-2 p-2 bg-muted rounded-lg">
                        <FileText className="h-4 w-4" />
                        <span className="text-sm flex-1 truncate">{file.name}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setFile(null)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    )}

                    <div className="flex gap-2 w-full items-end">
                      <Input
                        placeholder="Type your message..."
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendMessage();
                          }
                        }}
                        disabled={isLoading || tokenLoading}
                        className="flex-1 min-h-[40px]"
                      />

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isLoading}
                      >
                        <Upload className="h-4 w-4" />
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={clearChat}
                        disabled={isLoading || messages.length === 0}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>

                      <Button
                        size="sm"
                        onClick={() => handleSendMessage()}
                        disabled={(!input.trim() && !file) || isLoading || tokenLoading}
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </CardFooter>
                </>
              )}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
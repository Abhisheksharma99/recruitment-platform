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
import { AIChatMarkdown } from "@/components/ui/markdown-renderer"
import { AISuggestionsBanner } from "@/components/ai/ai-suggestions-banner";
import { dynamicTipsSystem } from "@/lib/agents/dynamic-tips-system";
import { uiActionSystem } from "@/lib/agents/ui-action-system";

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  agent?: string;
  tokensUsed?: number;
  error?: boolean;
  uiActions?: any[];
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
  const [currentTips, setCurrentTips] = useState<any[]>([]);
  const [showTips, setShowTips] = useState(true);
  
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
    updateContextualTips();

    // Update tips every 30 seconds for freshness
    const tipInterval = setInterval(updateContextualTips, 30000);

    // Add welcome message with dynamic capabilities
    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      role: 'system',
      content: `🚀 **Welcome to the Advanced AI Agent Chat!**

I'm your intelligent recruitment assistant with comprehensive capabilities:

**🔍 Comprehensive Features:**
• **Candidate Search & Matching**: Find perfect candidates using AI
• **Resume Processing**: Upload and analyze resumes instantly
• **Pipeline Management**: Move candidates through hiring stages
• **Scheduling**: Book interviews and manage calendars
• **Communication**: Send emails, messages, and notifications
• **Analytics**: Generate insights and reports
• **Admin Management**: Manage users, settings, and system configuration
• **Employee Wellbeing**: Monitor team health and satisfaction
• **Performance Management**: Goals, reviews, and career development
• **Payroll Management**: Payroll processing, compensation, and benefits
• **VR Onboarding**: Virtual reality onboarding experiences
• **Credential Vault**: Secure credential and certificate management
• **Time & Attendance**: Time tracking, timesheets, and scheduling
• **Org Chart Builder**: Create organizational charts and hierarchies
• **Testing & Assessment**: Advanced candidate testing and evaluation
• **Workflow Automation**: Automated HR processes and workflows

**💡 I Can Perform Real Actions:**
• Navigate to any page in the application
• Click buttons and fill forms for you
• Export data and generate reports
• Open modals and configure settings
• Apply filters and search automatically

**🎯 Try These Advanced Examples:**
- "Find React developers in San Francisco"
- "Show me candidates"
- "Export attendance data"
- "Open the pipeline"
- "What can you do?"

How can I help you today? Click the action buttons below to get started! 🤖`,
      timestamp: new Date(),
      agent: 'system',
      uiActions: [
        uiActionSystem.createNavigationAction('/candidates', 'View All Candidates'),
        uiActionSystem.createNavigationAction('/ai/resume-matching', 'AI Resume Matching'),
        uiActionSystem.createNavigationAction('/dashboard/admin', 'Dashboard'),
        uiActionSystem.createNavigationAction('/hrm/attendance', 'Time & Attendance')
      ]
    };

    setMessages([welcomeMessage]);

    // Cleanup interval
    return () => {
      clearInterval(tipInterval);
    };
  }, []);

  const updateContextualTips = () => {
    const pathname = window.location.pathname;
    const tips = dynamicTipsSystem.getTipsForContext({
      currentPage: pathname,
      userRole: 'admin' // You can get this from user context
    });

    console.log('🔍 Updated contextual tips:', tips);
    setCurrentTips(tips);
  };

  const executeStreamingUIActions = async (uiActions: any[]) => {
    for (const action of uiActions.slice(0, 3)) { // Limit to first 3 actions for safety
      try {
        await executeUIActionDirect(action);
        await new Promise(resolve => setTimeout(resolve, 1000)); // Delay between actions
      } catch (error) {
        console.error('Failed to execute UI action:', error);
      }
    }
  };

  const executeUIActionDirect = async (action: any) => {
    console.log('🔥 EXECUTING UI ACTION:', action);
    console.log('🔍 Action type:', action.type);
    console.log('🔍 Action route:', action.route);
    console.log('🔍 Full action object:', JSON.stringify(action, null, 2));

    switch (action.type) {
      case 'navigation':
        if (action.route) {
          console.log('🚀 Starting navigation to:', action.route);
          try {
            await router.push(action.route);
            console.log('✅ Navigation completed successfully');
            toast({
              title: "Navigation",
              description: `Navigated to ${action.route}`,
            });
          } catch (navError) {
            console.error('❌ Navigation failed:', navError);
            toast({
              title: "Navigation Failed",
              description: `Could not navigate to ${action.route}`,
              variant: "destructive"
            });
          }
        } else {
          console.warn('⚠️ No route specified in navigation action');
        }
        break;

      case 'button_click':
        if (action.selector) {
          // Try the provided selector first
          let element = document.querySelector(action.selector);

          // If not found, try data-action attributes
          if (!element && action.target) {
            element = document.querySelector(`[data-action="${action.target}"]`);
          }

          // If still not found, try other common patterns
          if (!element && action.description) {
            const descLower = action.description.toLowerCase();
            if (descLower.includes('navigate') && descLower.includes('to')) {
              // Look for navigation elements
              element = document.querySelector(`[data-action="navigate"]`);
            }
          }

          if (element) {
            (element as HTMLElement).click();
            toast({
              title: "Action Executed",
              description: action.description,
            });
          } else if (action.clientScript) {
            try {
              eval(action.clientScript);
              toast({
                title: "Action Executed",
                description: action.description,
              });
            } catch (scriptError) {
              console.error('Script execution error:', scriptError);
              toast({
                title: "Action Failed",
                description: "Could not find element to click",
                variant: "destructive"
              });
            }
          } else {
            toast({
              title: "Action Failed",
              description: "Could not find element to click",
              variant: "destructive"
            });
          }
        }
        break;

      case 'modal_open':
        // First try to find modal trigger button with data attributes
        let modalTrigger = null;
        if (action.modalType) {
          modalTrigger = document.querySelector(`[data-modal-type="${action.modalType}"]`);
        }

        if (modalTrigger) {
          // Click the button that opens the modal
          (modalTrigger as HTMLElement).click();
          toast({
            title: "Modal Opened",
            description: action.description,
          });
        } else {
          // Fallback to custom event
          const modalEvent = new CustomEvent('openModal', {
            detail: {
              modalType: action.modalType,
              data: action.data
            }
          });
          document.dispatchEvent(modalEvent);
          toast({
            title: "Modal Event Triggered",
            description: action.description,
          });
        }
        break;

      case 'data_export':
        // First try to find export button with data attributes
        let exportButton = null;
        if (action.dataSource && action.exportType) {
          exportButton = document.querySelector(`[data-action="data_export"][data-source="${action.dataSource}"][data-export-type="${action.exportType}"]`);
        }

        if (!exportButton && action.dataSource) {
          exportButton = document.querySelector(`[data-action="data_export"][data-source="${action.dataSource}"]`);
        }

        if (!exportButton) {
          exportButton = document.querySelector(`[data-action="data_export"]`);
        }

        if (exportButton) {
          // Click the export button
          (exportButton as HTMLElement).click();
          toast({
            title: "Export Started",
            description: action.description,
          });
        } else {
          // Fallback to custom event
          const exportEvent = new CustomEvent('exportData', {
            detail: {
              exportType: action.exportType,
              dataSource: action.dataSource,
              filters: action.filters
            }
          });
          document.dispatchEvent(exportEvent);
          toast({
            title: "Export Event Triggered",
            description: action.description,
          });
        }
        break;

      case 'filter_apply':
        // Apply filters to current page
        const filterEvent = new CustomEvent('applyFilters', {
          detail: {
            filters: action.filters,
            clearPrevious: action.clearPrevious
          }
        });
        document.dispatchEvent(filterEvent);
        toast({
          title: "Filters Applied",
          description: action.description,
        });
        break;

      default:
        console.warn('⚠️ Unknown action type:', action.type);
        console.log('Available action types: navigation, button_click, modal_open, data_export, filter_apply');
        toast({
          title: "Unknown Action",
          description: `Action type '${action.type}' is not supported`,
          variant: "destructive"
        });
    }
  };

  const executeUIAction = async (actionId: string, parameters?: Record<string, any>) => {
    try {
      // Set up the router for the UI action system
      uiActionSystem.setRouter(router);

      const result = await uiActionSystem.executeAction(actionId, parameters);

      if (result.success && result.data) {
        const { type, ...actionData } = result.data;

        switch (type) {
          case 'NAVIGATION':
            if (actionData.route) {
              await router.push(actionData.route);
              toast({
                title: "Navigation",
                description: `Navigated to ${actionData.route}`,
              });
            }
            break;

          case 'BUTTON_CLICK':
            if (actionData.script) {
              // Execute the client-side script
              try {
                eval(actionData.script);
                toast({
                  title: "Action Executed",
                  description: result.message,
                });
              } catch (scriptError) {
                console.error('Script execution error:', scriptError);
              }
            }
            break;

          case 'MODAL_OPEN':
            // This would trigger modal opening logic
            toast({
              title: "Modal Action",
              description: `Opening ${actionData.modalType} modal`,
            });
            break;

          case 'DATA_EXPORT':
            // This would trigger export functionality
            toast({
              title: "Export Started",
              description: `Exporting ${actionData.dataSource} as ${actionData.exportType}`,
            });
            break;

          default:
            toast({
              title: "Action",
              description: result.message,
            });
        }
      } else {
        toast({
          title: "Action Failed",
          description: result.message,
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('UI Action execution error:', error);
      toast({
        title: "Action Error",
        description: "Failed to execute action",
        variant: "destructive"
      });
    }
  };

  const loadAgentInfo = async () => {
    try {
      console.log('🔍 Loading agent info...');
      const response = await fetch('/api/ai/agent-chat', {
        method: 'GET',
        credentials: 'include' // Include cookies for authentication
      });
      
      console.log('📊 Agent info response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('📊 Agent info data:', data);
        setCapabilities(data.capabilities || []);
        setAvailableAgents(data.availableAgents || []);
        setTokenInfo(data.tokenInfo);
        console.log('🎫 Token info set:', data.tokenInfo);
      } else {
        const errorData = await response.json();
        console.error('❌ Failed to load agent info:', errorData);
      }
    } catch (error) {
      console.error('❌ Error loading agent info:', error);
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

                    // Execute UI actions if available
                    if (eventData.uiActions && eventData.uiActions.length > 0) {
                      console.log('🎯 Executing UI actions:', eventData.uiActions);

                      // Add action buttons to the last message
                      setMessages(prev => prev.map(msg =>
                        msg.id === assistantMessageId
                          ? { ...msg, uiActions: eventData.uiActions }
                          : msg
                      ));

                      // Auto-execute first action after a delay (if it's navigation or safe action)
                      setTimeout(async () => {
                        const firstAction = eventData.uiActions[0];
                        if (firstAction && (firstAction.type === 'navigation' || firstAction.type === 'filter_apply')) {
                          await executeUIActionDirect(firstAction);
                        }
                      }, 2000);
                    }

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

  // DYNAMIC QUICK ACTIONS based on current context
  const quickActions = currentTips.length > 0
    ? currentTips.slice(0, 4).map(tip => {
        // Extract the actual action from actionSuggestion
        const actionSuggestion = tip.actionSuggestion || '';
        if (actionSuggestion.includes("Try: '") && actionSuggestion.includes("'")) {
          const match = actionSuggestion.match(/Try: '([^']+)'/);
          if (match) return match[1];
        }
        // Fallback to a cleaner version of the message
        return tip.message.replace(/[💡🎯⚡📊🕒🤖📝📈🔄📋🚀💼🛠️]/g, '').trim().slice(0, 40) + '...';
      })
    : [
        "Find React developers in San Francisco",
        "Process resume file and add candidate",
        "Show pipeline analytics for this month",
        "Schedule interview for top candidate"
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

            {/* Dynamic Tips Section */}
            {showTips && currentTips.length > 0 && (
              <div className="mt-2 space-y-1">
                {currentTips.slice(0, 2).map((tip, index) => (
                  <div key={tip.id} className="flex items-center gap-2 text-xs text-blue-600 bg-blue-50 rounded p-2">
                    <span>{tip.message}</span>
                    {tip.actionSuggestion && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 text-xs"
                        onClick={() => setInput(tip.actionSuggestion)}
                      >
                        Try It
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 text-xs text-muted-foreground"
                  onClick={() => setShowTips(false)}
                >
                  Hide Tips
                </Button>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-sm text-muted-foreground">
              {tokenInfo ? (
                <Badge variant={tokenInfo.remainingTokens > 1000 ? "default" : "destructive"}>
                  {tokenInfo.remainingTokens.toLocaleString()} tokens left
                </Badge>
              ) : (
                <Badge variant="outline">
                  Loading tokens...
                </Badge>
              )}
            </div>
            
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

                    {/* UI Action Buttons */}
                    {message.uiActions && message.uiActions.length > 0 && (
                      <div className="mt-3 space-y-2">
                        <div className="text-xs font-medium text-muted-foreground mb-2">
                          🤖 Available Actions:
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {message.uiActions.slice(0, 4).map((action, index) => (
                            <Button
                              key={index}
                              size="sm"
                              variant={index === 0 ? "default" : "outline"}
                              className={`text-xs h-7 ${index === 0 ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                              onClick={() => {
                                console.log('🖱️ Button clicked for action:', action);
                                executeUIActionDirect(action);
                              }}
                            >
                              {action.type === 'navigation' && '🔗'}
                              {action.type === 'button_click' && '👆'}
                              {action.type === 'modal_open' && '📋'}
                              {action.type === 'data_export' && '📊'}
                              {action.type === 'filter_apply' && '🔍'}
                              <span className="ml-1">
                                {action.description || action.type}
                              </span>
                            </Button>
                          ))}
                        </div>
                        {message.uiActions.length > 4 && (
                          <div className="text-xs text-muted-foreground">
                            +{message.uiActions.length - 4} more actions available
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
                onClick={() => {
                  console.log('📨 Sending quick action message:', action);
                  sendMessage(action);
                }}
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
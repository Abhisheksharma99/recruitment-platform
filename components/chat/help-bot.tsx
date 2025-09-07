"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { MessageCircle, Send, X, Bot, User, FileText } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { usePathname } from "next/navigation"
import { AIChatMarkdown } from "@/components/ui/markdown-renderer"

interface ChatMessage {
  id: string
  type: "user" | "bot"
  content: string
  timestamp: Date
  suggestions?: string[]
  documents?: Array<{
    title: string
    url: string
    relevance: number
  }>
}

interface Document {
  id: string
  title: string
  category: string
  tags: string[]
  content: string
  url: string
  relevantPages: string[]
}

export function HelpBot() {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const [contextDocs, setContextDocs] = useState<Document[]>([])
  const pathname = usePathname()

  useEffect(() => {
    // Load context-aware documents based on current page
    const loadContextDocs = async () => {
      try {
        const response = await fetch(`/api/docs/context?page=${pathname}`)
        if (response.ok) {
          const docs = await response.json()
          setContextDocs(docs)
        }
      } catch (error) {
        console.error("Failed to load context docs:", error)
      }
    }

    loadContextDocs()
  }, [pathname])

  useEffect(() => {
    // Initialize with welcome message and context suggestions
    if (isOpen && messages.length === 0) {
      const welcomeMessage: ChatMessage = {
        id: "welcome",
        type: "bot",
        content: `Hi! I'm your AI assistant. I can help you with questions about ${getPageContext(pathname)}. What would you like to know?`,
        timestamp: new Date(),
        suggestions: getContextSuggestions(pathname),
        documents: contextDocs.slice(0, 3).map((doc) => ({
          title: doc.title,
          url: doc.url,
          relevance: 0.9,
        })),
      }
      setMessages([welcomeMessage])
    }
  }, [isOpen, pathname, contextDocs])

  const getPageContext = (path: string) => {
    if (path.includes("/ai/")) return "AI features and analysis tools"
    if (path.includes("/hrm/")) return "HR management and employee tools"
    if (path.includes("/jobs")) return "job posting and management"
    if (path.includes("/applications")) return "application tracking and management"
    if (path.includes("/candidates")) return "candidate management"
    if (path.includes("/dashboard")) return "dashboard features and navigation"
    return "the recruitment platform"
  }

  const getContextSuggestions = (path: string) => {
    if (path.includes("/ai/resume-matching")) {
      return [
        "How does AI resume matching work?",
        "What factors affect match scores?",
        "How to improve match accuracy?",
      ]
    }
    if (path.includes("/ai/culture-fit")) {
      return ["How is culture fit calculated?", "What company values are used?", "How to interpret scores?"]
    }
    if (path.includes("/hrm/skill-gap")) {
      return ["How to run skill gap analysis?", "Understanding skill recommendations", "Creating training plans"]
    }
    if (path.includes("/jobs")) {
      return ["How to post a new job?", "Managing job applications", "Setting up job requirements"]
    }
    return ["Getting started guide", "Platform overview", "Common tasks"]
  }

  const handleSendMessage = async () => {
    if (!input.trim()) return

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      type: "user",
      content: input,
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setIsTyping(true)

    try {
      const response = await fetch("/api/chat/help-bot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: input,
          context: pathname,
          documents: contextDocs,
        }),
      })

      if (response.ok) {
        const botResponse = await response.json()
        const botMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          type: "bot",
          content: botResponse.content,
          timestamp: new Date(),
          suggestions: botResponse.suggestions,
          documents: botResponse.documents,
        }
        setMessages((prev) => [...prev, botMessage])
      }
    } catch (error) {
      console.error("Chat error:", error)
    } finally {
      setIsTyping(false)
    }
  }

  const handleSuggestionClick = (suggestion: string) => {
    setInput(suggestion)
  }

  return (
    <>
      {/* Chat Toggle Button */}
      <motion.div
        className="fixed bottom-6 right-6 z-50"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 1 }}
      >
        <Button
          onClick={() => setIsOpen(!isOpen)}
          className="w-14 h-14 rounded-full shadow-lg bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
        >
          {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        </Button>
      </motion.div>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 100, scale: 0.8 }}
            className="fixed bottom-24 right-6 w-96 h-[500px] z-40"
          >
            <Card className="h-full flex flex-col shadow-2xl">
              <CardHeader className="bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-t-lg">
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-5 w-5" />
                  AI Help Assistant
                  <Badge variant="secondary" className="ml-auto">
                    Online
                  </Badge>
                </CardTitle>
              </CardHeader>

              <CardContent className="flex-1 flex flex-col p-0">
                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {messages.map((message) => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex gap-3 ${message.type === "user" ? "justify-end" : "justify-start"}`}
                    >
                      {message.type === "bot" && (
                        <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
                          <Bot className="h-4 w-4 text-white" />
                        </div>
                      )}

                      <div
                        className={`max-w-[80%] p-3 rounded-lg ${
                          message.type === "user"
                            ? "bg-blue-500 text-white"
                            : "bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white"
                        }`}
                      >
                        <AIChatMarkdown content={message.content} className="text-sm" />

                        {/* Suggestions */}
                        {message.suggestions && (
                          <div className="mt-3 space-y-1">
                            {message.suggestions.map((suggestion, index) => (
                              <button
                                key={index}
                                onClick={() => handleSuggestionClick(suggestion)}
                                className="block w-full text-left text-xs p-2 bg-white/10 hover:bg-white/20 rounded transition-colors"
                              >
                                {suggestion}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Related Documents */}
                        {message.documents && message.documents.length > 0 && (
                          <div className="mt-3 space-y-1">
                            <div className="text-xs font-medium opacity-75">Related docs:</div>
                            {message.documents.map((doc, index) => (
                              <a
                                key={index}
                                href={doc.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1 text-xs p-1 hover:bg-white/10 rounded transition-colors"
                              >
                                <FileText className="h-3 w-3" />
                                {doc.title}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>

                      {message.type === "user" && (
                        <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center flex-shrink-0">
                          <User className="h-4 w-4 text-gray-600" />
                        </div>
                      )}
                    </motion.div>
                  ))}

                  {/* Typing Indicator */}
                  {isTyping && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
                      <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                        <Bot className="h-4 w-4 text-white" />
                      </div>
                      <div className="bg-gray-100 dark:bg-gray-800 p-3 rounded-lg">
                        <div className="flex gap-1">
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                          <div
                            className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                            style={{ animationDelay: "0.1s" }}
                          ></div>
                          <div
                            className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                            style={{ animationDelay: "0.2s" }}
                          ></div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>

                {/* Input */}
                <div className="p-4 border-t">
                  <div className="flex gap-2">
                    <Input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Ask me anything..."
                      onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
                      className="flex-1"
                    />
                    <Button onClick={handleSendMessage} disabled={!input.trim() || isTyping}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

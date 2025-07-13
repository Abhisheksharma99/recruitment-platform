"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { MessageSquare, Smile, Frown, Meh, Brain, RefreshCw } from "lucide-react"
import { motion } from "framer-motion"
import { toast } from "sonner"

interface Message {
  id: string
  sender: string
  content: string
  timestamp: string
  sentiment?: "positive" | "negative" | "neutral"
  confidence?: number
  keywords?: string[]
}

export function SentimentAnalysisPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      sender: "Jane Doe",
      content:
        "I am really excited about this opportunity! The role seems perfect for my skills and I would love to contribute to your team.",
      timestamp: "2024-01-20T10:30:00Z",
    },
    {
      id: "2",
      sender: "John Smith",
      content: "Thank you for considering my application. I have some concerns about the salary range mentioned.",
      timestamp: "2024-01-20T11:15:00Z",
    },
    {
      id: "3",
      sender: "Alice Johnson",
      content: "The interview process was smooth and professional. Looking forward to hearing back from you.",
      timestamp: "2024-01-20T14:20:00Z",
    },
    {
      id: "4",
      sender: "Bob Wilson",
      content:
        "I am disappointed with the lack of response to my follow-up emails. This reflects poorly on the company.",
      timestamp: "2024-01-20T16:45:00Z",
    },
  ])
  const [analyzing, setAnalyzing] = useState(false)

  const handleAnalyze = async () => {
    setAnalyzing(true)
    try {
      const response = await fetch("/api/ai/sentiment-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
      })

      if (response.ok) {
        const data = await response.json()
        setMessages(data.analyzedMessages)
        toast.success("Sentiment analysis complete!")
      } else {
        toast.error("Analysis failed")
      }
    } catch (error) {
      toast.error("Error during analysis")
    } finally {
      setAnalyzing(false)
    }
  }

  const getSentimentIcon = (sentiment: string) => {
    switch (sentiment) {
      case "positive":
        return <Smile className="h-4 w-4 text-green-500" />
      case "negative":
        return <Frown className="h-4 w-4 text-red-500" />
      default:
        return <Meh className="h-4 w-4 text-gray-500" />
    }
  }

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case "positive":
        return "bg-green-100 text-green-800 border-green-200"
      case "negative":
        return "bg-red-100 text-red-800 border-red-200"
      default:
        return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const sentimentStats = {
    positive: messages.filter((m) => m.sentiment === "positive").length,
    negative: messages.filter((m) => m.sentiment === "negative").length,
    neutral: messages.filter((m) => m.sentiment === "neutral").length,
    total: messages.length,
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Brain className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Sentiment Analysis</h1>
            <p className="text-gray-600 dark:text-gray-400">Analyze the emotional tone of candidate communications</p>
          </div>
        </div>
        <Button onClick={handleAnalyze} disabled={analyzing}>
          {analyzing ? (
            <>
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Brain className="h-4 w-4 mr-2" />
              Analyze Messages
            </>
          )}
        </Button>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Messages</p>
                <p className="text-2xl font-bold">{sentimentStats.total}</p>
              </div>
              <MessageSquare className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Positive</p>
                <p className="text-2xl font-bold text-green-600">{sentimentStats.positive}</p>
              </div>
              <Smile className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Neutral</p>
                <p className="text-2xl font-bold text-gray-600">{sentimentStats.neutral}</p>
              </div>
              <Meh className="h-8 w-8 text-gray-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Negative</p>
                <p className="text-2xl font-bold text-red-600">{sentimentStats.negative}</p>
              </div>
              <Frown className="h-8 w-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Messages List */}
      <Card>
        <CardHeader>
          <CardTitle>Message Analysis</CardTitle>
          <CardDescription>Candidate messages with sentiment analysis results</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {messages.map((message, index) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className={`p-4 rounded-lg border ${
                  message.sentiment ? getSentimentColor(message.sentiment) : "bg-gray-50 border-gray-200"
                }`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>
                        {message.sender
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-sm">{message.sender}</p>
                      <p className="text-xs text-gray-500">{new Date(message.timestamp).toLocaleString()}</p>
                    </div>
                  </div>

                  {message.sentiment && (
                    <div className="flex items-center gap-2">
                      {getSentimentIcon(message.sentiment)}
                      <Badge variant="outline" className="text-xs">
                        {message.sentiment} ({Math.round((message.confidence || 0) * 100)}%)
                      </Badge>
                    </div>
                  )}
                </div>

                <p className="text-sm mb-3">{message.content}</p>

                {message.keywords && message.keywords.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {message.keywords.map((keyword, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">
                        {keyword}
                      </Badge>
                    ))}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MessageSquare, Search, Send, Paperclip, MoreVertical, Star, Archive, Users, Clock } from "lucide-react"
import { toast } from "sonner"

interface Message {
  id: string
  senderId: string
  senderName: string
  senderRole: string
  content: string
  timestamp: string
  read: boolean
}

interface Conversation {
  id: string
  participantId: string
  participantName: string
  participantRole: string
  participantTitle: string
  lastMessage: string
  lastMessageTime: string
  unreadCount: number
  jobTitle?: string
  applicationStatus?: string
  messages: Message[]
  starred: boolean
  archived: boolean
  priority: "high" | "medium" | "low"
}

export function RecruiterMessagesPage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)
  const [newMessage, setNewMessage] = useState("")
  const [searchTerm, setSearchTerm] = useState("")
  const [activeTab, setActiveTab] = useState("all")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchConversations()
  }, [])

  const fetchConversations = async () => {
    try {
      // In a real app, this would be an API call
      const mockConversations: Conversation[] = [
        {
          id: "1",
          participantId: "candidate-1",
          participantName: "John Doe",
          participantRole: "candidate",
          participantTitle: "Senior Frontend Developer",
          lastMessage: "Thank you for considering my application. I'm very excited about this opportunity.",
          lastMessageTime: "2024-01-16T14:30:00Z",
          unreadCount: 1,
          jobTitle: "Senior Frontend Developer",
          applicationStatus: "interview",
          starred: true,
          archived: false,
          priority: "high",
          messages: [
            {
              id: "1",
              senderId: "recruiter-1",
              senderName: "Sarah Johnson",
              senderRole: "recruiter",
              content:
                "Hi John, I've reviewed your profile and I'm impressed with your React experience. I'd like to schedule a call to discuss the Senior Frontend Developer position.",
              timestamp: "2024-01-16T10:00:00Z",
              read: true,
            },
            {
              id: "2",
              senderId: "candidate-1",
              senderName: "John Doe",
              senderRole: "candidate",
              content:
                "Hi Sarah! Thank you for reaching out. I'm very interested in the position. I'm available for a call this week. What times work best for you?",
              timestamp: "2024-01-16T11:15:00Z",
              read: true,
            },
            {
              id: "3",
              senderId: "candidate-1",
              senderName: "John Doe",
              senderRole: "candidate",
              content:
                "Thank you for considering my application. I'm very excited about this opportunity and would love to learn more about the team and projects.",
              timestamp: "2024-01-16T14:30:00Z",
              read: false,
            },
          ],
        },
        {
          id: "2",
          participantId: "candidate-2",
          participantName: "Sarah Wilson",
          participantRole: "candidate",
          participantTitle: "UX Designer",
          lastMessage: "I've completed the design challenge. Where should I submit it?",
          lastMessageTime: "2024-01-15T16:45:00Z",
          unreadCount: 2,
          jobTitle: "Senior UX Designer",
          applicationStatus: "assessment",
          starred: false,
          archived: false,
          priority: "high",
          messages: [
            {
              id: "4",
              senderId: "candidate-2",
              senderName: "Sarah Wilson",
              senderRole: "candidate",
              content: "I've completed the design challenge. Where should I submit it?",
              timestamp: "2024-01-15T16:45:00Z",
              read: false,
            },
          ],
        },
        {
          id: "3",
          participantId: "candidate-3",
          participantName: "Michael Chen",
          participantRole: "candidate",
          participantTitle: "Backend Developer",
          lastMessage: "Looking forward to our technical interview tomorrow.",
          lastMessageTime: "2024-01-15T10:20:00Z",
          unreadCount: 0,
          jobTitle: "Senior Backend Developer",
          applicationStatus: "interview",
          starred: false,
          archived: false,
          priority: "medium",
          messages: [
            {
              id: "5",
              senderId: "candidate-3",
              senderName: "Michael Chen",
              senderRole: "candidate",
              content: "Looking forward to our technical interview tomorrow. Should I prepare anything specific?",
              timestamp: "2024-01-15T10:20:00Z",
              read: true,
            },
          ],
        },
        {
          id: "4",
          participantId: "hiring-manager-1",
          participantName: "David Kim",
          participantRole: "hiring_manager",
          participantTitle: "Engineering Manager",
          lastMessage: "Can we discuss the frontend candidates this week?",
          lastMessageTime: "2024-01-14T14:15:00Z",
          unreadCount: 0,
          starred: false,
          archived: false,
          priority: "medium",
          messages: [
            {
              id: "6",
              senderId: "hiring-manager-1",
              senderName: "David Kim",
              senderRole: "hiring_manager",
              content:
                "Can we discuss the frontend candidates this week? I'd like to review the pipeline and plan next steps.",
              timestamp: "2024-01-14T14:15:00Z",
              read: true,
            },
          ],
        },
      ]
      setConversations(mockConversations)
      setSelectedConversation(mockConversations[0])
    } catch (error) {
      console.error("Failed to fetch conversations:", error)
      toast.error("Failed to load messages")
    } finally {
      setLoading(false)
    }
  }

  const handleSendMessage = () => {
    if (!newMessage.trim() || !selectedConversation) return

    const message: Message = {
      id: Date.now().toString(),
      senderId: "recruiter-1",
      senderName: "Sarah Johnson",
      senderRole: "recruiter",
      content: newMessage,
      timestamp: new Date().toISOString(),
      read: true,
    }

    const updatedConversation = {
      ...selectedConversation,
      messages: [...selectedConversation.messages, message],
      lastMessage: newMessage,
      lastMessageTime: new Date().toISOString(),
    }

    setConversations(conversations.map((conv) => (conv.id === selectedConversation.id ? updatedConversation : conv)))
    setSelectedConversation(updatedConversation)
    setNewMessage("")
    toast.success("Message sent")
  }

  const handleStarConversation = (conversationId: string) => {
    setConversations(
      conversations.map((conv) => (conv.id === conversationId ? { ...conv, starred: !conv.starred } : conv)),
    )
  }

  const handleArchiveConversation = (conversationId: string) => {
    setConversations(
      conversations.map((conv) => (conv.id === conversationId ? { ...conv, archived: !conv.archived } : conv)),
    )
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-red-100 text-red-800"
      case "medium":
        return "bg-yellow-100 text-yellow-800"
      case "low":
        return "bg-green-100 text-green-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "applied":
        return "bg-blue-100 text-blue-800"
      case "screening":
        return "bg-yellow-100 text-yellow-800"
      case "interview":
        return "bg-purple-100 text-purple-800"
      case "assessment":
        return "bg-orange-100 text-orange-800"
      case "offer":
        return "bg-green-100 text-green-800"
      case "rejected":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const filteredConversations = conversations.filter((conv) => {
    if (conv.archived && activeTab !== "archived") return false
    if (!conv.archived && activeTab === "archived") return false

    const matchesSearch =
      conv.participantName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (conv.jobTitle && conv.jobTitle.toLowerCase().includes(searchTerm.toLowerCase()))

    const matchesTab =
      activeTab === "all" ||
      (activeTab === "candidates" && conv.participantRole === "candidate") ||
      (activeTab === "team" && conv.participantRole === "hiring_manager") ||
      (activeTab === "starred" && conv.starred) ||
      (activeTab === "unread" && conv.unreadCount > 0) ||
      (activeTab === "archived" && conv.archived)

    return matchesSearch && matchesTab
  })

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Messages</h1>
        <p className="text-gray-600 dark:text-gray-400">Communicate with candidates and team members</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <MessageSquare className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Conversations</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{conversations.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Unread Messages</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {conversations.reduce((sum, conv) => sum + conv.unreadCount, 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Star className="h-8 w-8 text-yellow-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Starred</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {conversations.filter((conv) => conv.starred).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Clock className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">High Priority</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {conversations.filter((conv) => conv.priority === "high").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-300px)]">
        {/* Conversations List */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center">
              <MessageSquare className="h-5 w-5 mr-2" />
              Conversations
            </CardTitle>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search conversations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="candidates">Candidates</TabsTrigger>
                <TabsTrigger value="team">Team</TabsTrigger>
              </TabsList>
              <div className="flex justify-center space-x-1 p-2 border-b">
                <Button
                  variant={activeTab === "starred" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setActiveTab("starred")}
                >
                  <Star className="h-3 w-3 mr-1" />
                  Starred
                </Button>
                <Button
                  variant={activeTab === "unread" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setActiveTab("unread")}
                >
                  Unread
                </Button>
                <Button
                  variant={activeTab === "archived" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setActiveTab("archived")}
                >
                  <Archive className="h-3 w-3 mr-1" />
                  Archived
                </Button>
              </div>
            </Tabs>
            <ScrollArea className="h-[500px]">
              <div className="space-y-1">
                {filteredConversations.map((conversation) => (
                  <div
                    key={conversation.id}
                    className={`p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 border-b ${
                      selectedConversation?.id === conversation.id ? "bg-blue-50 dark:bg-blue-900/20" : ""
                    }`}
                    onClick={() => setSelectedConversation(conversation)}
                  >
                    <div className="flex items-start space-x-3">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src="/placeholder.svg" />
                        <AvatarFallback>
                          {conversation.participantName
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-medium truncate">{conversation.participantName}</h3>
                          <div className="flex items-center space-x-1">
                            {conversation.starred && <Star className="h-3 w-3 text-yellow-500 fill-current" />}
                            {conversation.unreadCount > 0 && (
                              <Badge variant="destructive" className="text-xs">
                                {conversation.unreadCount}
                              </Badge>
                            )}
                            <Badge className={getPriorityColor(conversation.priority)} variant="outline">
                              {conversation.priority}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-xs text-gray-600">{conversation.participantTitle}</p>
                        {conversation.jobTitle && (
                          <p className="text-xs text-blue-600 font-medium">{conversation.jobTitle}</p>
                        )}
                        {conversation.applicationStatus && (
                          <Badge className={getStatusColor(conversation.applicationStatus)} variant="outline">
                            {conversation.applicationStatus}
                          </Badge>
                        )}
                        <p className="text-sm text-gray-600 truncate mt-1">{conversation.lastMessage}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {new Date(conversation.lastMessageTime).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Message Thread */}
        <Card className="lg:col-span-2">
          {selectedConversation ? (
            <>
              <CardHeader className="border-b">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src="/placeholder.svg" />
                      <AvatarFallback>
                        {selectedConversation.participantName
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="font-medium">{selectedConversation.participantName}</h3>
                      <p className="text-sm text-gray-600">{selectedConversation.participantTitle}</p>
                      {selectedConversation.jobTitle && (
                        <p className="text-sm text-blue-600 font-medium">Re: {selectedConversation.jobTitle}</p>
                      )}
                      {selectedConversation.applicationStatus && (
                        <Badge className={getStatusColor(selectedConversation.applicationStatus)} variant="outline">
                          {selectedConversation.applicationStatus}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge className={getPriorityColor(selectedConversation.priority)} variant="outline">
                      {selectedConversation.priority} priority
                    </Badge>
                    <Button variant="ghost" size="icon" onClick={() => handleStarConversation(selectedConversation.id)}>
                      <Star
                        className={`h-4 w-4 ${
                          selectedConversation.starred ? "text-yellow-500 fill-current" : "text-gray-400"
                        }`}
                      />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleArchiveConversation(selectedConversation.id)}
                    >
                      <Archive className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[400px] p-4">
                  <div className="space-y-4">
                    {selectedConversation.messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.senderRole === "recruiter" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[70%] p-3 rounded-lg ${
                            message.senderRole === "recruiter"
                              ? "bg-blue-600 text-white"
                              : "bg-gray-100 dark:bg-gray-800"
                          }`}
                        >
                          <p className="text-sm">{message.content}</p>
                          <p
                            className={`text-xs mt-1 ${
                              message.senderRole === "recruiter" ? "text-blue-100" : "text-gray-500"
                            }`}
                          >
                            {new Date(message.timestamp).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
                <div className="border-t p-4">
                  <div className="flex items-end space-x-2">
                    <div className="flex-1">
                      <Textarea
                        placeholder="Type your message..."
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        rows={3}
                        onKeyPress={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault()
                            handleSendMessage()
                          }
                        }}
                      />
                    </div>
                    <div className="flex flex-col space-y-2">
                      <Button variant="ghost" size="icon">
                        <Paperclip className="h-4 w-4" />
                      </Button>
                      <Button onClick={handleSendMessage} disabled={!newMessage.trim()}>
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <MessageSquare className="h-12 w-12 mx-auto text-gray-400" />
                <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">No conversation selected</h3>
                <p className="mt-1 text-gray-600">Choose a conversation from the list to start messaging</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

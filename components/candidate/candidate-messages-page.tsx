"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger
} from "@/components/ui/responsive-modal"
import { MessageSquare, Search, Send, Paperclip, MoreVertical, Star, Archive, Plus, Users } from "lucide-react"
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
  participantCompany: string
  lastMessage: string
  lastMessageTime: string
  unreadCount: number
  jobTitle?: string
  messages: Message[]
  starred: boolean
  archived: boolean
}

interface Recruiter {
  id: string
  name: string
  email: string
  role: string
  company: string
}

export function CandidateMessagesPage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)
  const [newMessage, setNewMessage] = useState("")
  const [searchTerm, setSearchTerm] = useState("")
  const [loading, setLoading] = useState(true)
  const [recruiters, setRecruiters] = useState<Recruiter[]>([])
  const [showNewConversation, setShowNewConversation] = useState(false)

  useEffect(() => {
    fetchConversations()
    fetchRecruiters()
  }, [])

  const fetchRecruiters = async () => {
    try {
      const response = await fetch('/api/recruiters', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (response.ok) {
        const data = await response.json()
        setRecruiters(data.recruiters || [])
      }
    } catch (error) {
      console.error("Failed to fetch recruiters:", error)
    }
  }

  const fetchConversations = async () => {
    try {
      const response = await fetch('/api/conversations', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error(`Failed to fetch conversations: ${response.statusText}`)
      }

      const data = await response.json()
      const fetchedConversations = data.conversations || []

      setConversations(fetchedConversations)
      if (fetchedConversations.length > 0) {
        setSelectedConversation(fetchedConversations[0])
      }
    } catch (error) {
      console.error("Failed to fetch conversations:", error)
      toast.error("Failed to load messages")
      setConversations([])
    } finally {
      setLoading(false)
    }
  }

  const startNewConversation = async (recruiterId: string) => {
    try {
      const response = await fetch(`/api/conversations/${recruiterId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error('Failed to start conversation')
      }

      const conversation = await response.json()

      // Add to conversations list if not already there
      const existingIndex = conversations.findIndex(c => c.id === conversation.id)
      if (existingIndex === -1) {
        setConversations([conversation, ...conversations])
      }

      setSelectedConversation(conversation)
      setShowNewConversation(false)
      toast.success("Conversation started")
    } catch (error) {
      console.error('Failed to start conversation:', error)
      toast.error("Failed to start conversation")
    }
  }

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation) return

    try {
      let endpoint = `/api/applications/${selectedConversation.id}/messages`
      let body: any = { content: newMessage.trim() }

      // If this is a new conversation, use the general send endpoint
      if (selectedConversation.id.startsWith('new_')) {
        endpoint = '/api/messages/send'
        body = {
          recipientId: selectedConversation.participantId,
          content: newMessage.trim(),
          applicationId: selectedConversation.id,
        }
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })

      if (!response.ok) {
        throw new Error('Failed to send message')
      }

      const data = await response.json()
      const sentMessage = data.message
      const actualApplicationId = data.applicationId

      // Update local state
      const updatedConversation = {
        ...selectedConversation,
        id: actualApplicationId, // Update to actual application ID
        messages: [...selectedConversation.messages, sentMessage],
        lastMessage: newMessage,
        lastMessageTime: new Date().toISOString(),
      }

      setConversations(conversations.map((conv) =>
        (conv.id === selectedConversation.id || conv.id === actualApplicationId)
          ? updatedConversation
          : conv
      ))
      setSelectedConversation(updatedConversation)
      setNewMessage("")
      toast.success("Message sent")
    } catch (error) {
      console.error('Failed to send message:', error)
      toast.error("Failed to send message")
    }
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

  const filteredConversations = conversations.filter(
    (conv) =>
      !conv.archived &&
      (conv.participantName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        conv.participantCompany.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (conv.jobTitle && conv.jobTitle.toLowerCase().includes(searchTerm.toLowerCase()))),
  )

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
 <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Messages</h1>
 <p className="text-muted-foreground">Communicate with recruiters and hiring managers</p>
      </div>

 <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-200px)]">
        {/* Conversations List */}
 <Card className="lg:col-span-1">
          <CardHeader>
 <div className="flex items-center justify-between mb-4">
 <CardTitle className="flex items-center">
 <MessageSquare className="h-5 w-5 mr-2" />
                Conversations
              </CardTitle>
              <ResponsiveModal open={showNewConversation} onOpenChange={setShowNewConversation}>
                <ResponsiveModalTrigger asChild>
                  <Button size="sm" variant="outline">
 <Plus className="h-4 w-4 mr-2" />
                    New
                  </Button>
                </ResponsiveModalTrigger>
                <ResponsiveModalContent>
                  <ResponsiveModalHeader>
                    <ResponsiveModalTitle>Start New Conversation</ResponsiveModalTitle>
                    <ResponsiveModalDescription>Select a recruiter or admin to message</ResponsiveModalDescription>
                  </ResponsiveModalHeader>
 <ScrollArea className="h-[400px] mt-4">
 <div className="space-y-2">
                      {recruiters.map((recruiter) => (
                        <div
                          key={recruiter.id}
 className="p-3 border rounded-lg hover:bg-muted dark:hover:bg-card cursor-pointer"
                          onClick={() => startNewConversation(recruiter.id)}
                        >
 <div className="flex items-center space-x-3">
 <Avatar className="h-10 w-10">
                              <AvatarFallback>
                                {recruiter.name.split(' ').map(n => n[0]).join('')}
                              </AvatarFallback>
                            </Avatar>
 <div className="flex-1">
 <h3 className="font-medium">{recruiter.name}</h3>
 <p className="text-sm text-muted-foreground">{recruiter.role}</p>
 <p className="text-xs text-muted-foreground">{recruiter.company}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                      {recruiters.length === 0 && (
 <div className="text-center py-8">
 <Users className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
 <p className="text-muted-foreground">No recruiters available</p>
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                </ResponsiveModalContent>
              </ResponsiveModal>
            </div>
 <div className="relative">
 <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search conversations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
 className="pl-10"
              />
            </div>
          </CardHeader>
 <CardContent className="p-0">
 <ScrollArea className="h-[500px]">
 <div className="space-y-1">
                {filteredConversations.map((conversation) => (
                  <div
                    key={conversation.id}
 className={`p-4 cursor-pointer hover:bg-muted dark:hover:bg-card border-b ${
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
                          </div>
                        </div>
 <p className="text-xs text-muted-foreground">{conversation.participantCompany}</p>
                        {conversation.jobTitle && (
 <p className="text-xs text-blue-600 font-medium">{conversation.jobTitle}</p>
                        )}
 <p className="text-sm text-muted-foreground truncate mt-1">{conversation.lastMessage}</p>
 <p className="text-xs text-muted-foreground mt-1">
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
 <p className="text-sm text-muted-foreground">
                        {selectedConversation.participantRole} at {selectedConversation.participantCompany}
                      </p>
                      {selectedConversation.jobTitle && (
 <p className="text-sm text-blue-600 font-medium">Re: {selectedConversation.jobTitle}</p>
                      )}
                    </div>
                  </div>
 <div className="flex items-center space-x-2">
                    <Button variant="ghost" size="icon" onClick={() => handleStarConversation(selectedConversation.id)}>
                      <Star
 className={`h-4 w-4 ${
                          selectedConversation.starred ? "text-yellow-500 fill-current" : "text-muted-foreground"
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
 className={`flex ${message.senderRole === "candidate" ? "justify-end" : "justify-start"}`}
                      >
                        <div
 className={`max-w-[70%] p-3 rounded-lg ${
                            message.senderRole === "candidate"
                              ? "bg-blue-600 text-white"
                              : "bg-muted"
                          }`}
                        >
 <p className="text-sm">{message.content}</p>
                          <p
 className={`text-xs mt-1 ${
                              message.senderRole === "candidate" ? "text-blue-100" : "text-muted-foreground"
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
 <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground" />
 <h3 className="mt-4 text-lg font-medium text-foreground">No conversation selected</h3>
 <p className="mt-1 text-muted-foreground">Choose a conversation from the list to start messaging</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

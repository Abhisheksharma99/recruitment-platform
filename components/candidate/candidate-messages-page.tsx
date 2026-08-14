"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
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
 <div className="space-y-4">
        <div>
 <h1 className="page-title text-foreground">Messages</h1>
 <p className="text-[12.5px] text-muted-foreground">Conversations with recruiters and hiring managers</p>
        </div>
 <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
 <Skeleton className="h-64 rounded-lg" />
 <Skeleton className="h-64 rounded-lg lg:col-span-2" />
        </div>
      </div>
    )
  }

  return (
 <div className="space-y-4">
      <div>
 <h1 className="page-title text-foreground">Messages</h1>
 <p className="text-[12.5px] text-muted-foreground">Conversations with recruiters and hiring managers</p>
      </div>

 <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[calc(100vh-200px)]">
        {/* Conversations List */}
 <Card className="lg:col-span-1">
 <CardHeader className="px-4 py-2.5 border-b space-y-0">
 <div className="flex items-center justify-between mb-2">
 <CardTitle className="section-header flex items-center">
 <MessageSquare className="h-4 w-4 mr-2 text-muted-foreground" />
                Conversations
              </CardTitle>
              <ResponsiveModal open={showNewConversation} onOpenChange={setShowNewConversation}>
                <ResponsiveModalTrigger asChild>
 <Button size="sm" variant="outline" className="h-8 text-[12.5px]">
 <Plus className="h-3.5 w-3.5 mr-1.5" />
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
 className="p-3 border rounded-md hover:bg-surface-subtle transition-colors duration-150 cursor-pointer"
                          onClick={() => startNewConversation(recruiter.id)}
                        >
 <div className="flex items-center gap-3">
 <Avatar className="h-9 w-9">
 <AvatarFallback className="bg-primary-soft text-primary text-xs font-medium">
                                {recruiter.name.split(' ').map(n => n[0]).join('')}
                              </AvatarFallback>
                            </Avatar>
 <div className="flex-1">
 <h3 className="text-[13px] font-medium text-foreground">{recruiter.name}</h3>
 <p className="text-meta text-muted-foreground">{recruiter.role}</p>
 <p className="text-meta text-faint">{recruiter.company}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                      {recruiters.length === 0 && (
 <div className="text-center py-8">
 <Users className="h-10 w-10 mx-auto text-faint mb-2" />
 <p className="text-[12.5px] text-muted-foreground">No recruiters available</p>
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                </ResponsiveModalContent>
              </ResponsiveModal>
            </div>
 <div className="relative">
 <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-faint h-4 w-4" />
              <Input
                placeholder="Search conversations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
 className="pl-9 h-8 text-[12.5px] rounded-md"
              />
            </div>
          </CardHeader>
 <CardContent className="p-0">
 <ScrollArea className="h-[500px]">
              {filteredConversations.length === 0 ? (
 <div className="text-center py-10">
 <MessageSquare className="h-10 w-10 mx-auto text-faint" />
 <h3 className="mt-3 text-[13.5px] font-semibold text-foreground">No conversations</h3>
 <p className="mt-1 text-[12.5px] text-muted-foreground">
                    Messages from recruiters about your applications will appear here.
                  </p>
                </div>
              ) : (
 <div className="divide-y divide-border-subtle">
                {filteredConversations.map((conversation) => {
                  const isUnread = conversation.unreadCount > 0
                  const isSelected = selectedConversation?.id === conversation.id
                  return (
                  <div
                    key={conversation.id}
 className={`p-3 cursor-pointer transition-colors duration-150 ${
                      isSelected
                        ? "bg-accent"
                        : isUnread
                          ? "bg-primary-soft hover:bg-surface-subtle"
                          : "hover:bg-surface-subtle"
                    }`}
                    onClick={() => setSelectedConversation(conversation)}
                  >
 <div className="flex items-start gap-3">
 <Avatar className="h-8 w-8">
                        <AvatarImage src="/placeholder.svg" />
 <AvatarFallback className="bg-violet-soft text-violet text-[11px] font-medium">
                          {conversation.participantName
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </AvatarFallback>
                      </Avatar>
 <div className="flex-1 min-w-0">
 <div className="flex items-center justify-between gap-2">
 <h3 className={`text-[13px] truncate text-foreground ${isUnread ? "font-semibold" : "font-medium"}`}>
                            {conversation.participantName}
                          </h3>
 <div className="flex items-center gap-1.5 shrink-0">
 {conversation.starred && <Star className="h-3 w-3 text-warning fill-current" />}
 {isUnread && <span className="h-2 w-2 rounded-full bg-primary" aria-label={`${conversation.unreadCount} unread`} />}
                          </div>
                        </div>
 <p className="text-meta text-muted-foreground">{conversation.participantCompany}</p>
                        {conversation.jobTitle && (
 <p className="text-meta text-primary">{conversation.jobTitle}</p>
                        )}
 <p className={`text-[12.5px] truncate mt-0.5 ${isUnread ? "text-foreground" : "text-muted-foreground"}`}>
                          {conversation.lastMessage}
                        </p>
 <p className="text-meta text-faint mt-0.5">
                          {new Date(conversation.lastMessageTime).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                  )
                })}
              </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Message Thread */}
 <Card className="lg:col-span-2">
          {selectedConversation ? (
            <>
 <CardHeader className="border-b px-4 py-3">
 <div className="flex items-center justify-between">
 <div className="flex items-center gap-3">
 <Avatar className="h-9 w-9">
                      <AvatarImage src="/placeholder.svg" />
 <AvatarFallback className="bg-violet-soft text-violet text-xs font-medium">
                        {selectedConversation.participantName
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    <div>
 <div className="flex items-center gap-2">
 <h3 className="text-[13.5px] font-semibold text-foreground">{selectedConversation.participantName}</h3>
 <StatusBadge tone="neutral" label={selectedConversation.participantRole || "Recruiter"} />
                      </div>
 <p className="text-meta text-muted-foreground">
                        {selectedConversation.participantRole} at {selectedConversation.participantCompany}
                      </p>
                      {selectedConversation.jobTitle && (
 <p className="text-meta text-primary">Re: {selectedConversation.jobTitle}</p>
                      )}
                    </div>
                  </div>
 <div className="flex items-center gap-1">
 <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleStarConversation(selectedConversation.id)}>
                      <Star
 className={`h-4 w-4 ${
                          selectedConversation.starred ? "text-warning fill-current" : "text-muted-foreground"
                        }`}
                      />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
 className="h-8 w-8"
                      onClick={() => handleArchiveConversation(selectedConversation.id)}
                    >
 <Archive className="h-4 w-4" />
                    </Button>
 <Button variant="ghost" size="icon" className="h-8 w-8">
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
                              ? "bg-primary text-primary-foreground"
                              : "bg-surface-subtle border"
                          }`}
                        >
 <p className="text-[13px]">{message.content}</p>
                          <p
 className={`text-meta mt-1 ${
                              message.senderRole === "candidate" ? "text-primary-foreground/70" : "text-muted-foreground"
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
 <Button variant="ghost" size="icon" className="h-8 w-8">
 <Paperclip className="h-4 w-4" />
                      </Button>
 <Button size="icon" className="h-8 w-8" onClick={handleSendMessage} disabled={!newMessage.trim()}>
 <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </>
          ) : (
 <div className="flex items-center justify-center h-full min-h-[240px]">
 <div className="text-center">
 <MessageSquare className="h-10 w-10 mx-auto text-faint" />
 <h3 className="mt-3 text-[13.5px] font-semibold text-foreground">No conversation selected</h3>
 <p className="mt-1 text-[12.5px] text-muted-foreground">Choose a conversation from the list to start messaging</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

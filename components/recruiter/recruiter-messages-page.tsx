"use client"
import { useState, useEffect } from "react"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Send, Paperclip, X, MessageSquare, Phone, Video, MoreVertical } from "lucide-react"
import { useAuth } from "../providers/auth-provider"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

interface Message {
  id: string
  senderId: string
  senderName: string
  senderRole: string
  content: string
  timestamp: string
  read: boolean
  attachments?: Attachment[]
}

interface Attachment {
  id: string
  name: string
  url: string
  type: string
}

interface Conversation {
  id: string
  participantId: string
  participantName: string
  participantRole: string
  participantTitle: string
  participantEmail: string
  profilePicture?: string
  messages: Message[]
  jobTitle?: string
  applicationStatus?: string
  unreadCount: number
}

interface Candidate {
  id: string
  name: string
  email: string
  title: string
  profilePicture?: string
  status: string
  appliedJobs?: string[]
}

interface MessagingComponentProps {
  candidate: Candidate | null
  isOpen: boolean
  onClose: () => void
}

const showToast = (message: string, type: 'success' | 'error' = 'success') => {
  console.log(`${type.toUpperCase()}: ${message}`)
}

export function MessagingComponent({ candidate, isOpen, onClose }: MessagingComponentProps) {
  const { user: currentUser } = useAuth()
  const [conversation, setConversation] = useState<Conversation | null>(null)
  const [newMessage, setNewMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [eventSource, setEventSource] = useState<EventSource | null>(null)

  useEffect(() => {
    if (candidate && isOpen) {
      fetchOrCreateConversation(candidate.id)
      setupSSE()
    } else {
      // Cleanup SSE when modal closes
      if (eventSource) {
        eventSource.close()
        setEventSource(null)
      }
    }

    // Cleanup on unmount
    return () => {
      if (eventSource) {
        eventSource.close()
      }
    }
  }, [candidate, isOpen])

  const setupSSE = () => {
    try {
      const sse = new EventSource('/api/messages?stream=true')
      
      sse.onopen = () => {
        console.log('SSE connection opened')
      }
      
      sse.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          
          if (data.type === 'new_message' && conversation) {
            // Add new message to conversation if it belongs to current conversation
            if (data.data.conversationId === conversation.id) {
              setConversation(prev => prev ? {
                ...prev,
                messages: [...prev.messages, data.data],
              } : null)
            }
          }
        } catch (error) {
          console.error('Error parsing SSE message:', error)
        }
      }
      
      sse.onerror = (error) => {
        console.error('SSE error:', error)
        sse.close()
        
        // Attempt to reconnect after 5 seconds
        setTimeout(() => {
          if (isOpen) {
            setupSSE()
          }
        }, 5000)
      }
      
      setEventSource(sse)
    } catch (error) {
      console.error('Failed to setup SSE:', error)
    }
  }

  const fetchOrCreateConversation = async (candidateId: string) => {
    setLoading(true)
    try {
      // First, try to fetch existing conversation
      const response = await fetch(`/api/conversations/candidate/${candidateId}`)

      let conversationData: Conversation

      if (response.ok) {
        // Conversation exists
        conversationData = await response.json()
        
        // Fetch messages for this conversation
        const messagesResponse = await fetch(`/api/messages?conversationId=${conversationData.id}`)
        if (messagesResponse.ok) {
          const messagesData = await messagesResponse.json()
          conversationData.messages = messagesData.messages || []
        }
      } else if (response.status === 404) {
        // Create new conversation
        const createResponse = await fetch('/api/conversations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            participantId: candidateId,
            participantType: 'candidate'
          }),
        })

        if (!createResponse.ok) {
          throw new Error('Failed to create conversation')
        }

        conversationData = await createResponse.json()
        conversationData.messages = [] // New conversation has no messages
      } else {
        throw new Error('Failed to fetch conversation')
      }

      // Enhance with candidate data
      const enhancedConversation: Conversation = {
        ...conversationData,
        participantName: candidate?.name || conversationData.participantName,
        participantTitle: candidate?.title || conversationData.participantTitle,
        participantEmail: candidate?.email || conversationData.participantEmail,
        profilePicture: candidate?.profilePicture,
        applicationStatus: candidate?.status,
        jobTitle: candidate?.appliedJobs?.[0] // Get first applied job as primary
      }

      setConversation(enhancedConversation)
    } catch (error) {
      console.error('Failed to fetch/create conversation:', error)
      showToast('Failed to load conversation', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !conversation || sending) return

    setSending(true)
    try {
      const messageData = {
        conversationId: conversation.id,
        content: newMessage.trim(),
        recipientId: conversation.participantId
      }

      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messageData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to send message')
      }

      const sentMessage: Message = await response.json()

      // Update conversation with new message (optimistic update)
      setConversation(prev => prev ? {
        ...prev,
        messages: [...prev.messages, sentMessage],
      } : null)

      setNewMessage("")
      showToast('Message sent successfully!')
    } catch (error) {
      console.error('Failed to send message:', error)
      showToast(error instanceof Error ? error.message : 'Failed to send message', 'error')
    } finally {
      setSending(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "new": return "bg-blue-100 text-blue-800"
      case "active": case "applied": return "bg-green-100 text-green-800"
      case "interviewing": case "interview_scheduled": return "bg-yellow-100 text-yellow-800"
      case "offered": return "bg-purple-100 text-purple-800"
      case "hired": return "bg-emerald-100 text-emerald-800"
      case "rejected": return "bg-red-100 text-red-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60)

    if (diffInHours < 24) {
      return date.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
      })
    } else {
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      })
    }
  }

  if (!candidate) return null

  return (
    <ResponsiveModal open={isOpen} onOpenChange={onClose}>
      <ResponsiveModalContent className="max-w-2xl max-h-[80vh] p-0">
        <ResponsiveModalHeader className="border-b p-4">
          <ResponsiveModalTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Avatar className="h-10 w-10">
                <AvatarImage src={candidate.profilePicture || "/placeholder.svg"} />
                <AvatarFallback>
                  {candidate.name.split(" ").map((n) => n[0]).join("")}
                </AvatarFallback>
              </Avatar>
              <div>
                <h3 className="font-semibold">{candidate.name}</h3>
                <p className="text-sm text-gray-600">{candidate.title}</p>
                {conversation?.jobTitle && (
                  <p className="text-xs text-blue-600 font-medium">
                    Re: {conversation.jobTitle}
                  </p>
                )}
                {conversation?.applicationStatus && (
                  <Badge 
                    className={getStatusColor(conversation.applicationStatus)} 
                    variant="outline"
                  >
                    {conversation.applicationStatus}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button variant="ghost" size="sm">
                <Phone className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm">
                <Video className="h-4 w-4" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem>View Profile</DropdownMenuItem>
                  <DropdownMenuItem>Schedule Interview</DropdownMenuItem>
                  <DropdownMenuItem>Add to Pipeline</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={onClose}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </ResponsiveModalTitle>
        </ResponsiveModalHeader>

        <div className="flex flex-col h-[60vh]">
          {/* Messages Area */}
          <ScrollArea className="flex-1 p-4">
            {loading ? (
              <div className="flex items-center justify-center h-32">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : conversation ? (
              <div className="space-y-4">
                {conversation.messages.length === 0 ? (
                  <div className="text-center py-8">
                    <MessageSquare className="h-12 w-12 mx-auto text-gray-400" />
                    <h3 className="mt-4 text-lg font-medium text-gray-900">
                      Start a conversation
                    </h3>
                    <p className="text-gray-600">
                      Send a message to {candidate.name} to begin the conversation.
                    </p>
                  </div>
                ) : (
                  conversation.messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${
                        message.senderRole === 'recruiter' || message.senderRole === 'admin' 
                          ? "justify-end" 
                          : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[70%] p-3 rounded-lg ${
                          message.senderRole === 'recruiter' || message.senderRole === 'admin'
                            ? "bg-blue-600 text-white"
                            : "bg-gray-100 dark:bg-gray-800"
                        }`}
                      >
                        <p className="text-sm">{message.content}</p>
                        <p
                          className={`text-xs mt-1 ${
                            message.senderRole === 'recruiter' || message.senderRole === 'admin'
                              ? "text-blue-100"
                              : "text-gray-500"
                          }`}
                        >
                          {formatTimestamp(message.timestamp)}
                          {!message.read && message.senderRole !== 'recruiter' && (
                            <span className="ml-2">●</span>
                          )}
                        </p>
                        {message.attachments && message.attachments.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {message.attachments.map((attachment) => (
                              <a
                                key={attachment.id}
                                href={attachment.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block text-xs underline hover:no-underline"
                              >
                                📎 {attachment.name}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <MessageSquare className="h-12 w-12 mx-auto text-gray-400" />
                <h3 className="mt-4 text-lg font-medium text-gray-900">
                  Unable to load conversation
                </h3>
                <p className="text-gray-600">
                  Please try again or contact support if the issue persists.
                </p>
              </div>
            )}
          </ScrollArea>

          {/* Message Input */}
          <div className="border-t p-4">
            <div className="flex items-end space-x-2">
              <div className="flex-1">
                <Textarea
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder={`Message ${candidate.name}...`}
                  rows={3}
                  className="resize-none"
                  disabled={sending || loading}
                />
              </div>
              <div className="flex flex-col space-y-2">
                <Button variant="ghost" size="sm" disabled={sending}>
                  <Paperclip className="h-4 w-4" />
                </Button>
                <Button 
                  onClick={handleSendMessage} 
                  disabled={!newMessage.trim() || sending || loading}
                  size="sm"
                >
                  {sending ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current"></div>
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2 mt-3">
              <Button variant="outline" size="sm" disabled={sending}>
                Schedule Interview
              </Button>
              <Button variant="outline" size="sm" disabled={sending}>
                Request Documents
              </Button>
              <Button variant="outline" size="sm" disabled={sending}>
                Send Assessment
              </Button>
            </div>
          </div>
        </div>
      </ResponsiveModalContent>
    </ResponsiveModal>
  )
}

export function RecruiterMessagesPage() {
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null)
  const [isMessagingOpen, setIsMessagingOpen] = useState(false)
  const [candidates, setCandidates] = useState<Candidate[]>([])

  // Mock data for now - in real app this would be fetched from API
  useEffect(() => {
    setCandidates([
      {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        title: 'Software Engineer',
        status: 'interviewed'
      },
      {
        id: '2',
        name: 'Jane Smith',
        email: 'jane@example.com',
        title: 'Product Manager',
        status: 'applied'
      }
    ])
  }, [])

  const handleMessageCandidate = (candidate: Candidate) => {
    setSelectedCandidate(candidate)
    setIsMessagingOpen(true)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Messages</h1>
        <p className="text-gray-600 dark:text-gray-400">Communicate with candidates</p>
      </div>

      <div className="grid gap-4">
        {candidates.map((candidate) => (
          <div key={candidate.id} className="p-4 border rounded-lg">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-medium">{candidate.name}</h3>
                <p className="text-sm text-gray-600">{candidate.title}</p>
              </div>
              <Button onClick={() => handleMessageCandidate(candidate)}>
                <MessageSquare className="h-4 w-4 mr-2" />
                Message
              </Button>
            </div>
          </div>
        ))}
      </div>

      <MessagingComponent
        candidate={selectedCandidate}
        isOpen={isMessagingOpen}
        onClose={() => setIsMessagingOpen(false)}
      />
    </div>
  )
}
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
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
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

      const responseData = await response.json()
      const sentMessage: Message = responseData.message || responseData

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
 <div className="flex items-center gap-3">
 <Avatar className="h-9 w-9">
                <AvatarImage src={candidate.profilePicture || "/placeholder.svg"} />
 <AvatarFallback className="bg-primary-soft text-primary text-xs font-medium">
                  {candidate.name.split(" ").map((n) => n[0]).join("")}
                </AvatarFallback>
              </Avatar>
              <div>
 <h3 className="text-[13.5px] font-semibold text-foreground">{candidate.name}</h3>
 <p className="text-meta text-muted-foreground">{candidate.title}</p>
                {conversation?.jobTitle && (
 <p className="text-meta text-primary">
                    Re: {conversation.jobTitle}
                  </p>
                )}
                {conversation?.applicationStatus && (
 <StatusBadge label={conversation.applicationStatus} className="mt-1" />
                )}
              </div>
            </div>
 <div className="flex items-center gap-1">
 <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
 <Phone className="h-4 w-4" />
              </Button>
 <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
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
 <div className="space-y-3">
 <Skeleton className="h-14 w-2/3" />
 <Skeleton className="h-14 w-2/3 ml-auto" />
 <Skeleton className="h-14 w-1/2" />
              </div>
            ) : conversation ? (
 <div className="space-y-4">
                {conversation.messages.length === 0 ? (
 <div className="text-center py-8">
 <MessageSquare className="h-10 w-10 mx-auto text-faint" />
 <h3 className="mt-3 text-[13.5px] font-semibold text-foreground">
                      Start a conversation
                    </h3>
 <p className="text-[12.5px] text-muted-foreground">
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
                            ? "bg-primary text-primary-foreground"
                            : "bg-surface-subtle border"
                        }`}
                      >
 <p className="text-[13px]">{message.content}</p>
                        <p
 className={`text-meta mt-1 ${
                            message.senderRole === 'recruiter' || message.senderRole === 'admin'
                              ? "text-primary-foreground/70"
                              : "text-muted-foreground"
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
 <MessageSquare className="h-10 w-10 mx-auto text-faint" />
 <h3 className="mt-3 text-[13.5px] font-semibold text-foreground">
                  Unable to load conversation
                </h3>
 <p className="text-[12.5px] text-muted-foreground">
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
 <Button variant="outline" size="sm" className="h-8 text-[12.5px]" disabled={sending}>
                Schedule Interview
              </Button>
 <Button variant="outline" size="sm" className="h-8 text-[12.5px]" disabled={sending}>
                Request Documents
              </Button>
 <Button variant="outline" size="sm" className="h-8 text-[12.5px]" disabled={sending}>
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

  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchCandidates = async () => {
      try {
        const response = await fetch('/api/candidates?limit=50', {
          credentials: 'include',
        })

        if (response.ok) {
          const data = await response.json()
          const candidateList: Candidate[] = (data.candidates || data.rows || []).map((c: any) => ({
            id: c.id,
            name: c.name || c.full_name || 'Unknown',
            email: c.email || '',
            title: c.title || c.current_title || 'Candidate',
            profilePicture: c.profile_picture || c.avatar_url,
            status: c.status || c.applicationStatus || 'applied',
            appliedJobs: c.applied_jobs || [],
          }))
          setCandidates(candidateList)
        }
      } catch (error) {
        console.error("Failed to fetch candidates:", error)
      } finally {
        setLoading(false)
      }
    }
    fetchCandidates()
  }, [])

  const handleMessageCandidate = (candidate: Candidate) => {
    setSelectedCandidate(candidate)
    setIsMessagingOpen(true)
  }

  const avatarTints = [
    "bg-primary-soft text-primary",
    "bg-violet-soft text-violet",
    "bg-success-soft text-success",
    "bg-warning-soft text-warning",
  ]

  return (
 <div className="space-y-4">
      <div>
 <h1 className="page-title text-foreground">Messages</h1>
 <p className="text-[12.5px] text-muted-foreground">Conversations with candidates in your pipeline</p>
      </div>

 <div className="rounded-lg border bg-card">
        {loading ? (
 <div className="divide-y divide-border-subtle">
            {[...Array(5)].map((_, i) => (
 <div key={i} className="flex items-center gap-3 px-4 py-3">
 <Skeleton className="h-8 w-8 rounded-full" />
 <div className="flex-1 space-y-1.5">
 <Skeleton className="h-3.5 w-40" />
 <Skeleton className="h-3 w-56" />
                </div>
              </div>
            ))}
          </div>
        ) : candidates.length === 0 ? (
 <div className="text-center py-12">
 <MessageSquare className="h-10 w-10 mx-auto text-faint" />
 <h3 className="mt-3 text-[13.5px] font-semibold text-foreground">No conversations yet</h3>
 <p className="mt-1 text-[12.5px] text-muted-foreground">
              Candidates will appear here once they apply to your roles.
            </p>
          </div>
        ) : (
 <div className="divide-y divide-border-subtle">
            {candidates.map((candidate, i) => (
              <div
                key={candidate.id}
 className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-subtle transition-colors duration-150"
              >
 <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-medium ${avatarTints[i % avatarTints.length]}`}>
                  {candidate.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                </div>
 <div className="min-w-0 flex-1">
 <div className="flex items-center gap-2">
 <span className="truncate text-[13px] font-medium text-foreground">{candidate.name}</span>
 <StatusBadge tone="neutral" label="Candidate" />
                  </div>
 <p className="truncate text-meta text-muted-foreground">{candidate.title}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
 className="h-8 shrink-0 text-[12.5px]"
                  onClick={() => handleMessageCandidate(candidate)}
                >
 <MessageSquare className="h-3.5 w-3.5 mr-1.5" />
                  Message
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <MessagingComponent
        candidate={selectedCandidate}
        isOpen={isMessagingOpen}
        onClose={() => setIsMessagingOpen(false)}
      />
    </div>
  )
}
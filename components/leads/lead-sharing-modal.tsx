'use client'

import React, { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import {
  Share2,
  Users,
  Calendar,
  Clock,
  Check,
  X,
  Eye,
  Edit,
  Trash2,
  UserPlus,
  Send,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react'

interface TenantUser {
  id: string
  name: string
  email: string
  role: string
  avatarUrl?: string
  isOnline: boolean
}

interface LeadShare {
  id: string
  leadId: string
  sharedWith: TenantUser
  sharedBy: TenantUser
  permissions: 'read' | 'write' | 'full'
  message?: string
  status: 'pending' | 'accepted' | 'declined' | 'expired'
  expiresAt?: string
  acceptedAt?: string
  createdAt: string
  lead: {
    companyName: string
    contactName?: string
  }
}

interface LeadSharingModalProps {
  leadId: string
  leadCompanyName: string
  trigger?: React.ReactNode
}

export default function LeadSharingModal({ leadId, leadCompanyName, trigger }: LeadSharingModalProps) {
  const [open, setOpen] = useState(false)
  const [tenantUsers, setTenantUsers] = useState<TenantUser[]>([])
  const [shares, setShares] = useState<LeadShare[]>([])
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'share' | 'existing'>('share')

  // Form state
  const [selectedUser, setSelectedUser] = useState<string>('')
  const [permissions, setPermissions] = useState<'read' | 'write' | 'full'>('read')
  const [message, setMessage] = useState('')
  const [expiresAt, setExpiresAt] = useState('')

  const fetchTenantUsers = async () => {
    try {
      const response = await fetch('/api/tenant/users')
      if (response.ok) {
        const data = await response.json()
        setTenantUsers(data.users)
      }
    } catch (error) {
      console.error('Error fetching tenant users:', error)
      toast.error('Failed to load team members')
    }
  }

  const fetchExistingShares = async () => {
    try {
      const response = await fetch('/api/leads/sharing')
      if (response.ok) {
        const data = await response.json()
        const leadShares = data.shares.filter((share: LeadShare) => share.leadId === leadId)
        setShares(leadShares)
      }
    } catch (error) {
      console.error('Error fetching shares:', error)
    }
  }

  const handleShare = async () => {
    if (!selectedUser || !permissions) {
      toast.error('Please select a user and permissions')
      return
    }

    setLoading(true)
    try {
      const response = await fetch('/api/leads/sharing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId,
          sharedWithUserId: selectedUser,
          permissions,
          message: message || undefined,
          expiresAt: expiresAt || undefined
        })
      })

      if (response.ok) {
        toast.success('Lead shared successfully')
        setSelectedUser('')
        setMessage('')
        setExpiresAt('')
        setPermissions('read')
        setActiveTab('existing')
        fetchExistingShares()
      } else {
        const data = await response.json()
        toast.error(data.error || 'Failed to share lead')
      }
    } catch (error) {
      toast.error('Error sharing lead')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateShareStatus = async (shareId: string, status: 'accepted' | 'declined') => {
    try {
      const response = await fetch('/api/leads/sharing', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shareId, status })
      })

      if (response.ok) {
        toast.success(`Share ${status}`)
        fetchExistingShares()
      } else {
        const data = await response.json()
        toast.error(data.error || `Failed to ${status} share`)
      }
    } catch (error) {
      toast.error(`Error ${status === 'accepted' ? 'accepting' : 'declining'} share`)
    }
  }

  const handleRevokeShare = async (shareId: string) => {
    try {
      const response = await fetch(`/api/leads/sharing?shareId=${shareId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        toast.success('Share revoked')
        fetchExistingShares()
      } else {
        toast.error('Failed to revoke share')
      }
    } catch (error) {
      toast.error('Error revoking share')
    }
  }

  useEffect(() => {
    if (open) {
      fetchTenantUsers()
      fetchExistingShares()
    }
  }, [open, leadId])

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'accepted': return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'declined': return <XCircle className="h-4 w-4 text-red-500" />
      case 'expired': return <Clock className="h-4 w-4 text-gray-500" />
      default: return <AlertCircle className="h-4 w-4 text-yellow-500" />
    }
  }

  const getPermissionIcon = (permission: string) => {
    switch (permission) {
      case 'read': return <Eye className="h-4 w-4" />
      case 'write': return <Edit className="h-4 w-4" />
      case 'full': return <Trash2 className="h-4 w-4" />
      default: return <Eye className="h-4 w-4" />
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <Share2 className="h-4 w-4 mr-2" />
            Share Lead
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Share Lead: {leadCompanyName}</DialogTitle>
          <DialogDescription>
            Share this lead with team members and manage existing shares
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Tab Navigation */}
          <div className="flex space-x-1 bg-muted p-1 rounded-lg">
            <Button
              variant={activeTab === 'share' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('share')}
              className="flex-1"
            >
              <UserPlus className="h-4 w-4 mr-2" />
              Share with Team
            </Button>
            <Button
              variant={activeTab === 'existing' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('existing')}
              className="flex-1"
            >
              <Users className="h-4 w-4 mr-2" />
              Existing Shares ({shares.length})
            </Button>
          </div>

          {activeTab === 'share' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="user-select">Team Member</Label>
                  <Select value={selectedUser} onValueChange={setSelectedUser}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select team member" />
                    </SelectTrigger>
                    <SelectContent>
                      {tenantUsers.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          <div className="flex items-center space-x-2">
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={user.avatarUrl} />
                              <AvatarFallback className="text-xs">
                                {user.name.split(' ').map(n => n[0]).join('')}
                              </AvatarFallback>
                            </Avatar>
                            <span>{user.name}</span>
                            <Badge variant="outline" className="text-xs">
                              {user.role}
                            </Badge>
                            {user.isOnline && (
                              <div className="h-2 w-2 bg-green-500 rounded-full" />
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="permissions">Permissions</Label>
                  <Select value={permissions} onValueChange={(value: 'read' | 'write' | 'full') => setPermissions(value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="read">
                        <div className="flex items-center space-x-2">
                          <Eye className="h-4 w-4" />
                          <span>Read Only</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="write">
                        <div className="flex items-center space-x-2">
                          <Edit className="h-4 w-4" />
                          <span>Read & Write</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="full">
                        <div className="flex items-center space-x-2">
                          <Trash2 className="h-4 w-4" />
                          <span>Full Access</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="message">Message (Optional)</Label>
                <Textarea
                  id="message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Add a note about why you're sharing this lead..."
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="expires">Expires At (Optional)</Label>
                <Input
                  id="expires"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  min={new Date().toISOString().slice(0, 16)}
                />
              </div>

              <Button onClick={handleShare} disabled={loading} className="w-full">
                <Send className="h-4 w-4 mr-2" />
                {loading ? 'Sharing...' : 'Share Lead'}
              </Button>
            </div>
          )}

          {activeTab === 'existing' && (
            <div className="space-y-4">
              {shares.length === 0 ? (
                <Card>
                  <CardContent className="flex items-center justify-center py-8">
                    <div className="text-center">
                      <Share2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-lg font-semibold">No Shares Yet</h3>
                      <p className="text-muted-foreground">
                        This lead hasn't been shared with anyone
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {shares.map((share) => (
                    <Card key={share.id}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <Avatar className="h-10 w-10">
                              <AvatarImage src={share.sharedWith.avatarUrl} />
                              <AvatarFallback>
                                {share.sharedWith.name.split(' ').map(n => n[0]).join('')}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="flex items-center space-x-2">
                                <p className="font-medium">{share.sharedWith.name}</p>
                                {getStatusIcon(share.status)}
                                <Badge variant="outline" className="text-xs">
                                  {share.status}
                                </Badge>
                              </div>
                              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                                {getPermissionIcon(share.permissions)}
                                <span>{share.permissions} access</span>
                                <span>•</span>
                                <span>{new Date(share.createdAt).toLocaleDateString()}</span>
                                {share.expiresAt && (
                                  <>
                                    <span>•</span>
                                    <span>Expires {new Date(share.expiresAt).toLocaleDateString()}</span>
                                  </>
                                )}
                              </div>
                              {share.message && (
                                <p className="text-sm text-muted-foreground mt-1">
                                  "{share.message}"
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            {share.status === 'pending' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleUpdateShareStatus(share.id, 'accepted')}
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleUpdateShareStatus(share.id, 'declined')}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRevokeShare(share.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
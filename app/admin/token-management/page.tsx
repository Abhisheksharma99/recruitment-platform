"use client"

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useToast } from '@/components/ui/use-toast'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Zap,
  Users,
  CreditCard,
  Settings,
  Crown,
  Star,
  Building2,
  Plus,
  CheckCircle,
  Clock,
  IndianRupee,
  RefreshCw
} from 'lucide-react'
import { ResponsiveTable, createColumns } from '@/components/ui/responsive-table'

interface UpgradeRequest {
  tenantId: string
  userId: string
  userEmail: string
  userName: string
  requestedPlan: string
  planName: string
  currentUsage: number
  requestDate: string
  status: 'pending' | 'approved' | 'rejected'
}

interface TokenPurchaseRequest {
  tenantId: string
  userId: string
  userEmail: string
  userName: string
  tokensRequested: number
  totalCost: number
  requestDate: string
  status: 'pending' | 'completed' | 'rejected'
}

interface TenantTokenInfo {
  tenantId: string
  tenantName: string
  currentPlan: string
  monthlyLimit: number
  usedThisMonth: number
  customTokens: number
  resetDate: string
  upgradeRequested: boolean
}

const TOKEN_PLANS = [
  {
    id: 'free',
    name: 'Free Plan',
    monthlyLimit: 50000,
    price: 0,
    color: 'gray'
  },
  {
    id: 'starter',
    name: 'Starter Plan',
    monthlyLimit: 200000,
    price: 2499,
    color: 'blue'
  },
  {
    id: 'professional',
    name: 'Professional Plan',
    monthlyLimit: 500000,
    price: 4999,
    color: 'purple'
  },
  {
    id: 'enterprise',
    name: 'Enterprise Plan',
    monthlyLimit: 1000000,
    price: 9999,
    color: 'gold'
  }
]

export default function TokenManagementPage() {
  const [upgradeRequests, setUpgradeRequests] = useState<UpgradeRequest[]>([])
  const [purchaseRequests, setPurchaseRequests] = useState<TokenPurchaseRequest[]>([])
  const [tenants, setTenants] = useState<TenantTokenInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedTenant, setSelectedTenant] = useState<string>('')
  const [tokensToAdd, setTokensToAdd] = useState<number>(10000)
  const [newPlan, setNewPlan] = useState<string>('')
  const { toast } = useToast()

  // Mock data for demonstration
  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      // Fetch real tenant token data from API
      const response = await fetch('/api/admin/tokens/manage', {
        credentials: 'include'
      })

      if (!response.ok) {
        throw new Error('Failed to fetch tenant data')
      }

      const data = await response.json()

      if (data.success && data.tenants) {
        setTenants(data.tenants)
      }

      // TODO: Fetch upgrade requests and purchase requests from their respective APIs
      // For now, keeping as empty arrays until those endpoints are created
      setUpgradeRequests([])
      setPurchaseRequests([])
    } catch (error) {
      console.error('Error loading data:', error)
      toast({
        title: 'Error',
        description: 'Failed to load token management data',
        variant: 'destructive'
      })
    } finally {
      setLoading(false)
    }
  }

  const handleApproveUpgrade = async (request: UpgradeRequest) => {
    try {
      // In a real app, this would make an API call to upgrade the tenant
      console.log('Approving upgrade:', request)

      toast({
        title: 'Upgrade Approved',
        description: `${request.userName} has been upgraded to ${request.planName}`,
      })

      // Update the request status
      setUpgradeRequests(prev =>
        prev.map(req =>
          req.tenantId === request.tenantId && req.userId === request.userId
            ? { ...req, status: 'approved' }
            : req
        )
      )
    } catch (error) {
      console.error('Error approving upgrade:', error)
      toast({
        title: 'Error',
        description: 'Failed to approve upgrade request',
        variant: 'destructive'
      })
    }
  }

  const handleRejectUpgrade = async (request: UpgradeRequest) => {
    try {
      console.log('Rejecting upgrade:', request)

      toast({
        title: 'Upgrade Rejected',
        description: `Upgrade request from ${request.userName} has been rejected`,
      })

      setUpgradeRequests(prev =>
        prev.map(req =>
          req.tenantId === request.tenantId && req.userId === request.userId
            ? { ...req, status: 'rejected' }
            : req
        )
      )
    } catch (error) {
      console.error('Error rejecting upgrade:', error)
      toast({
        title: 'Error',
        description: 'Failed to reject upgrade request',
        variant: 'destructive'
      })
    }
  }

  const handleCompletePurchase = async (request: TokenPurchaseRequest) => {
    try {
      console.log('Completing token purchase:', request)

      toast({
        title: 'Purchase Completed',
        description: `${request.tokensRequested.toLocaleString()} tokens added to ${request.userName}'s account`,
      })

      setPurchaseRequests(prev =>
        prev.map(req =>
          req.tenantId === request.tenantId && req.userId === request.userId
            ? { ...req, status: 'completed' }
            : req
        )
      )
    } catch (error) {
      console.error('Error completing purchase:', error)
      toast({
        title: 'Error',
        description: 'Failed to complete token purchase',
        variant: 'destructive'
      })
    }
  }

  const handleAddCustomTokens = async () => {
    if (!selectedTenant || tokensToAdd <= 0) return

    try {
      console.log('Adding custom tokens:', { tenantId: selectedTenant, tokens: tokensToAdd })

      const response = await fetch('/api/admin/tokens/manage', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'add_custom_tokens',
          tenantId: selectedTenant,
          tokensToAdd
        })
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to add custom tokens')
      }

      toast({
        title: 'Tokens Added',
        description: data.message || `${tokensToAdd.toLocaleString()} custom tokens added successfully`,
      })

      // Reload data to get updated values
      await loadData()

      setTokensToAdd(10000)
      setSelectedTenant('')
    } catch (error) {
      console.error('Error adding tokens:', error)
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to add custom tokens',
        variant: 'destructive'
      })
    }
  }

  const handleChangePlan = async () => {
    if (!selectedTenant || !newPlan) return

    try {
      const plan = TOKEN_PLANS.find(p => p.id === newPlan)
      if (!plan) return

      console.log('Changing plan:', { tenantId: selectedTenant, newPlan })

      const response = await fetch('/api/admin/tokens/manage', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'change_plan',
          tenantId: selectedTenant,
          newPlan,
          monthlyLimit: plan.monthlyLimit
        })
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to change plan')
      }

      toast({
        title: 'Plan Updated',
        description: data.message || `Plan changed to ${plan.name}`,
      })

      // Reload data to get updated values
      await loadData()

      setNewPlan('')
      setSelectedTenant('')
    } catch (error) {
      console.error('Error changing plan:', error)
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to change plan',
        variant: 'destructive'
      })
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="text-orange-600"><Clock className="h-3 w-3 mr-1" />Pending</Badge>
      case 'approved':
      case 'completed':
        return <Badge variant="outline" className="text-green-600"><CheckCircle className="h-3 w-3 mr-1" />Completed</Badge>
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const getPlanBadge = (planId: string) => {
    const plan = TOKEN_PLANS.find(p => p.id === planId)
    if (!plan) return <Badge variant="secondary">{planId}</Badge>

    const icons = {
      free: <Zap className="h-3 w-3 mr-1" />,
      starter: <Star className="h-3 w-3 mr-1" />,
      professional: <Crown className="h-3 w-3 mr-1" />,
      enterprise: <Building2 className="h-3 w-3 mr-1" />
    }

    return (
      <Badge variant="outline" className={`text-${plan.color}-600`}>
        {icons[planId as keyof typeof icons]}
        {plan.name}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Token Management</h1>
          <p className="text-muted-foreground">Manage AI token usage, upgrades, and purchases</p>
        </div>

        <Button onClick={loadData} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="upgrades">Upgrade Requests</TabsTrigger>
          <TabsTrigger value="purchases">Token Purchases</TabsTrigger>
          <TabsTrigger value="manage">Manage Tenants</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Tenants</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{tenants.length}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending Upgrades</CardTitle>
                <Crown className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {upgradeRequests.filter(r => r.status === 'pending').length}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending Purchases</CardTitle>
                <CreditCard className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {purchaseRequests.filter(r => r.status === 'pending').length}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  ₹{purchaseRequests.reduce((sum, req) => sum + req.totalCost, 0).toLocaleString()}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Tenant Overview</CardTitle>
              <CardDescription>Current token usage across all tenants</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveTable
                columns={createColumns<TenantTokenInfo>([
                  {
                    key: 'tenant',
                    label: 'Tenant',
                    mobileOrder: 1,
                    render: (tenant) => <span className="font-medium">{tenant.tenantName}</span>
                  },
                  {
                    key: 'plan',
                    label: 'Plan',
                    mobileOrder: 2,
                    render: (tenant) => getPlanBadge(tenant.currentPlan)
                  },
                  {
                    key: 'usage',
                    label: 'Usage',
                    mobileOrder: 3,
                    render: (tenant) => (
                      <div className="space-y-1">
                        <div className="text-sm">
                          {tenant.usedThisMonth.toLocaleString()} / {tenant.monthlyLimit.toLocaleString()}
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${
                              (tenant.usedThisMonth / tenant.monthlyLimit) > 0.9
                                ? 'bg-red-600'
                                : (tenant.usedThisMonth / tenant.monthlyLimit) > 0.7
                                  ? 'bg-orange-600'
                                  : 'bg-green-600'
                            }`}
                            style={{ width: `${Math.min((tenant.usedThisMonth / tenant.monthlyLimit) * 100, 100)}%` }}
                          />
                        </div>
                      </div>
                    )
                  },
                  {
                    key: 'customTokens',
                    label: 'Custom Tokens',
                    mobileOrder: 4,
                    render: (tenant) => tenant.customTokens.toLocaleString()
                  },
                  {
                    key: 'status',
                    label: 'Status',
                    mobileOrder: 5,
                    render: (tenant) => (
                      tenant.upgradeRequested ? (
                        <Badge variant="outline" className="text-orange-600">
                          <Clock className="h-3 w-3 mr-1" />
                          Upgrade Requested
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-green-600">Active</Badge>
                      )
                    )
                  }
                ])}
                data={tenants}
                getRowKey={(tenant) => tenant.tenantId}
                mobileCardTitle={(tenant) => tenant.tenantName}
                mobileCardSubtitle={(tenant) => tenant.currentPlan}
                emptyMessage="No tenants found"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="upgrades" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Plan Upgrade Requests</CardTitle>
              <CardDescription>Review and approve plan upgrade requests</CardDescription>
            </CardHeader>
            <CardContent>
              {upgradeRequests.length === 0 ? (
                <Alert>
                  <AlertDescription>No upgrade requests at this time.</AlertDescription>
                </Alert>
              ) : (
                <ResponsiveTable
                  columns={createColumns<UpgradeRequest>([
                    {
                      key: 'user',
                      label: 'User',
                      mobileOrder: 1,
                      render: (request) => (
                        <div>
                          <div className="font-medium">{request.userName}</div>
                          <div className="text-sm text-muted-foreground">{request.userEmail}</div>
                        </div>
                      )
                    },
                    {
                      key: 'usage',
                      label: 'Current Usage',
                      mobileOrder: 2,
                      render: (request) => request.currentUsage.toLocaleString() + ' tokens'
                    },
                    {
                      key: 'plan',
                      label: 'Requested Plan',
                      mobileOrder: 3,
                      render: (request) => getPlanBadge(request.requestedPlan)
                    },
                    {
                      key: 'date',
                      label: 'Request Date',
                      mobileOrder: 4,
                      render: (request) => new Date(request.requestDate).toLocaleDateString()
                    },
                    {
                      key: 'status',
                      label: 'Status',
                      mobileOrder: 5,
                      render: (request) => getStatusBadge(request.status)
                    },
                    {
                      key: 'actions',
                      label: 'Actions',
                      mobileOrder: 6,
                      render: (request) => (
                        request.status === 'pending' && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleApproveUpgrade(request)}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRejectUpgrade(request)}
                            >
                              Reject
                            </Button>
                          </div>
                        )
                      )
                    }
                  ])}
                  data={upgradeRequests}
                  getRowKey={(request) => `${request.tenantId}-${request.userId}`}
                  mobileCardTitle={(request) => request.userName}
                  mobileCardSubtitle={(request) => request.userEmail}
                  emptyMessage="No upgrade requests at this time."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="purchases" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Token Purchase Requests</CardTitle>
              <CardDescription>Review and process custom token purchases</CardDescription>
            </CardHeader>
            <CardContent>
              {purchaseRequests.length === 0 ? (
                <Alert>
                  <AlertDescription>No token purchase requests at this time.</AlertDescription>
                </Alert>
              ) : (
                <ResponsiveTable
                  columns={createColumns<TokenPurchaseRequest>([
                    {
                      key: 'user',
                      label: 'User',
                      mobileOrder: 1,
                      render: (request) => (
                        <div>
                          <div className="font-medium">{request.userName}</div>
                          <div className="text-sm text-muted-foreground">{request.userEmail}</div>
                        </div>
                      )
                    },
                    {
                      key: 'tokens',
                      label: 'Tokens Requested',
                      mobileOrder: 2,
                      render: (request) => request.tokensRequested.toLocaleString()
                    },
                    {
                      key: 'cost',
                      label: 'Total Cost',
                      mobileOrder: 3,
                      render: (request) => (
                        <div className="flex items-center">
                          <IndianRupee className="h-4 w-4 mr-1" />
                          {request.totalCost}
                        </div>
                      )
                    },
                    {
                      key: 'date',
                      label: 'Request Date',
                      mobileOrder: 4,
                      render: (request) => new Date(request.requestDate).toLocaleDateString()
                    },
                    {
                      key: 'status',
                      label: 'Status',
                      mobileOrder: 5,
                      render: (request) => getStatusBadge(request.status)
                    },
                    {
                      key: 'actions',
                      label: 'Actions',
                      mobileOrder: 6,
                      render: (request) => (
                        request.status === 'pending' && (
                          <Button
                            size="sm"
                            onClick={() => handleCompletePurchase(request)}
                          >
                            Mark Paid
                          </Button>
                        )
                      )
                    }
                  ])}
                  data={purchaseRequests}
                  getRowKey={(request) => `${request.tenantId}-${request.userId}`}
                  mobileCardTitle={(request) => request.userName}
                  mobileCardSubtitle={(request) => request.userEmail}
                  emptyMessage="No token purchase requests at this time."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="manage" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Add Custom Tokens</CardTitle>
                <CardDescription>Add custom tokens to a tenant's account</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="tenant-select">Select Tenant</Label>
                  <Select value={selectedTenant} onValueChange={setSelectedTenant}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a tenant" />
                    </SelectTrigger>
                    <SelectContent>
                      {tenants.map((tenant) => (
                        <SelectItem key={tenant.tenantId} value={tenant.tenantId}>
                          {tenant.tenantName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="tokens-amount">Tokens to Add</Label>
                  <Input
                    id="tokens-amount"
                    type="number"
                    value={tokensToAdd}
                    onChange={(e) => setTokensToAdd(parseInt(e.target.value) || 0)}
                    min="1000"
                    step="1000"
                  />
                </div>

                <Button
                  onClick={handleAddCustomTokens}
                  disabled={!selectedTenant || tokensToAdd <= 0}
                  className="w-full"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Tokens
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Change Plan</CardTitle>
                <CardDescription>Update a tenant's subscription plan</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="tenant-select-plan">Select Tenant</Label>
                  <Select value={selectedTenant} onValueChange={setSelectedTenant}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a tenant" />
                    </SelectTrigger>
                    <SelectContent>
                      {tenants.map((tenant) => (
                        <SelectItem key={tenant.tenantId} value={tenant.tenantId}>
                          {tenant.tenantName} - {getPlanBadge(tenant.currentPlan)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="new-plan">New Plan</Label>
                  <Select value={newPlan} onValueChange={setNewPlan}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a plan" />
                    </SelectTrigger>
                    <SelectContent>
                      {TOKEN_PLANS.map((plan) => (
                        <SelectItem key={plan.id} value={plan.id}>
                          {plan.name} - ₹{plan.price}/month
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  onClick={handleChangePlan}
                  disabled={!selectedTenant || !newPlan}
                  className="w-full"
                >
                  <Settings className="h-4 w-4 mr-2" />
                  Update Plan
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
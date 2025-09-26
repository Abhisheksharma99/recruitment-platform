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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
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
      // In a real app, this would fetch from APIs
      // For now, using mock data
      setUpgradeRequests([
        {
          tenantId: 'tenant-123',
          userId: 'user-456',
          userEmail: 'john@company.com',
          userName: 'John Doe',
          requestedPlan: 'professional',
          planName: 'Professional Plan',
          currentUsage: 45000,
          requestDate: new Date().toISOString(),
          status: 'pending'
        }
      ])

      setPurchaseRequests([
        {
          tenantId: 'tenant-789',
          userId: 'user-101',
          userEmail: 'jane@startup.com',
          userName: 'Jane Smith',
          tokensRequested: 25000,
          totalCost: 156,
          requestDate: new Date().toISOString(),
          status: 'pending'
        }
      ])

      setTenants([
        {
          tenantId: 'tenant-123',
          tenantName: 'Acme Corp',
          currentPlan: 'starter',
          monthlyLimit: 200000,
          usedThisMonth: 185000,
          customTokens: 5000,
          resetDate: '2025-10-01',
          upgradeRequested: true
        },
        {
          tenantId: 'tenant-789',
          tenantName: 'Tech Startup Inc',
          currentPlan: 'free',
          monthlyLimit: 50000,
          usedThisMonth: 49500,
          customTokens: 0,
          resetDate: '2025-10-01',
          upgradeRequested: false
        }
      ])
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

      toast({
        title: 'Tokens Added',
        description: `${tokensToAdd.toLocaleString()} custom tokens added successfully`,
      })

      // Update tenant info
      setTenants(prev =>
        prev.map(tenant =>
          tenant.tenantId === selectedTenant
            ? { ...tenant, customTokens: tenant.customTokens + tokensToAdd }
            : tenant
        )
      )

      setTokensToAdd(10000)
      setSelectedTenant('')
    } catch (error) {
      console.error('Error adding tokens:', error)
      toast({
        title: 'Error',
        description: 'Failed to add custom tokens',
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

      toast({
        title: 'Plan Updated',
        description: `Plan changed to ${plan.name}`,
      })

      setTenants(prev =>
        prev.map(tenant =>
          tenant.tenantId === selectedTenant
            ? { ...tenant, currentPlan: newPlan, monthlyLimit: plan.monthlyLimit }
            : tenant
        )
      )

      setNewPlan('')
      setSelectedTenant('')
    } catch (error) {
      console.error('Error changing plan:', error)
      toast({
        title: 'Error',
        description: 'Failed to change plan',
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
          <h1 className="text-3xl font-bold">Token Management</h1>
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
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tenant</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead>Custom Tokens</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenants.map((tenant) => (
                    <TableRow key={tenant.tenantId}>
                      <TableCell className="font-medium">{tenant.tenantName}</TableCell>
                      <TableCell>{getPlanBadge(tenant.currentPlan)}</TableCell>
                      <TableCell>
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
                      </TableCell>
                      <TableCell>{tenant.customTokens.toLocaleString()}</TableCell>
                      <TableCell>
                        {tenant.upgradeRequested ? (
                          <Badge variant="outline" className="text-orange-600">
                            <Clock className="h-3 w-3 mr-1" />
                            Upgrade Requested
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-green-600">Active</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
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
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Current Usage</TableHead>
                      <TableHead>Requested Plan</TableHead>
                      <TableHead>Request Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {upgradeRequests.map((request) => (
                      <TableRow key={`${request.tenantId}-${request.userId}`}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{request.userName}</div>
                            <div className="text-sm text-muted-foreground">{request.userEmail}</div>
                          </div>
                        </TableCell>
                        <TableCell>{request.currentUsage.toLocaleString()} tokens</TableCell>
                        <TableCell>{getPlanBadge(request.requestedPlan)}</TableCell>
                        <TableCell>{new Date(request.requestDate).toLocaleDateString()}</TableCell>
                        <TableCell>{getStatusBadge(request.status)}</TableCell>
                        <TableCell>
                          {request.status === 'pending' && (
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
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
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
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Tokens Requested</TableHead>
                      <TableHead>Total Cost</TableHead>
                      <TableHead>Request Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {purchaseRequests.map((request) => (
                      <TableRow key={`${request.tenantId}-${request.userId}`}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{request.userName}</div>
                            <div className="text-sm text-muted-foreground">{request.userEmail}</div>
                          </div>
                        </TableCell>
                        <TableCell>{request.tokensRequested.toLocaleString()}</TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <IndianRupee className="h-4 w-4 mr-1" />
                            {request.totalCost}
                          </div>
                        </TableCell>
                        <TableCell>{new Date(request.requestDate).toLocaleDateString()}</TableCell>
                        <TableCell>{getStatusBadge(request.status)}</TableCell>
                        <TableCell>
                          {request.status === 'pending' && (
                            <Button
                              size="sm"
                              onClick={() => handleCompletePurchase(request)}
                            >
                              Mark Paid
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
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
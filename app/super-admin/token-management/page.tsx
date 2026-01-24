"use client"

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useToast } from '@/components/ui/use-toast'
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
  IndianRupee,
  RefreshCw,
  AlertTriangle
} from 'lucide-react'
import { ResponsiveTable, createColumns } from '@/components/ui/responsive-table'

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

export default function SuperAdminTokenManagementPage() {
  const [tenants, setTenants] = useState<TenantTokenInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedTenant, setSelectedTenant] = useState<string>('')
  const [tokensToAdd, setTokensToAdd] = useState<number>(10000)
  const [newPlan, setNewPlan] = useState<string>('')
  const { toast } = useToast()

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

  const handleAddCustomTokens = async () => {
    if (!selectedTenant || tokensToAdd <= 0) {
      toast({
        title: 'Validation Error',
        description: 'Please select a tenant and enter a valid token amount',
        variant: 'destructive'
      })
      return
    }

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
    if (!selectedTenant || !newPlan) {
      toast({
        title: 'Validation Error',
        description: 'Please select a tenant and a plan',
        variant: 'destructive'
      })
      return
    }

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

  const getTenantName = (tenantId: string) => {
    const tenant = tenants.find(t => t.tenantId === tenantId)
    return tenant ? tenant.tenantName : 'Select tenant'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Token Management</h1>
          <p className="text-muted-foreground">Manage AI token usage and plans for all tenants</p>
        </div>

        <Button onClick={loadData} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Stats Overview */}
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
            <CardTitle className="text-sm font-medium">Total Monthly Tokens</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {tenants.reduce((sum, t) => sum + t.monthlyLimit, 0).toLocaleString()}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tokens Used</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {tenants.reduce((sum, t) => sum + t.usedThisMonth, 0).toLocaleString()}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Custom Tokens</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {tenants.reduce((sum, t) => sum + t.customTokens, 0).toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Management Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Add Custom Tokens
            </CardTitle>
            <CardDescription>Add custom tokens to a tenant's account (these don't expire)</CardDescription>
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
                      <div className="flex items-center gap-2">
                        <span>{tenant.tenantName}</span>
                        <Badge variant="outline" className="text-xs">
                          {tenant.currentPlan}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedTenant && (
                <Alert>
                  <AlertDescription>
                    <strong>{getTenantName(selectedTenant)}</strong>
                    <br />
                    Current: {tenants.find(t => t.tenantId === selectedTenant)?.usedThisMonth.toLocaleString()} / {tenants.find(t => t.tenantId === selectedTenant)?.monthlyLimit.toLocaleString()} tokens
                    <br />
                    Custom tokens: {tenants.find(t => t.tenantId === selectedTenant)?.customTokens.toLocaleString()}
                  </AlertDescription>
                </Alert>
              )}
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
                placeholder="Enter token amount (e.g., 10000)"
              />
              <p className="text-xs text-muted-foreground">
                Recommended increments: 10,000 | 25,000 | 50,000 | 100,000
              </p>
            </div>

            <Button
              onClick={handleAddCustomTokens}
              disabled={!selectedTenant || tokensToAdd <= 0}
              className="w-full"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add {tokensToAdd.toLocaleString()} Tokens
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Change Plan
            </CardTitle>
            <CardDescription>Update a tenant's subscription plan and monthly limit</CardDescription>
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
                      <div className="flex items-center gap-2">
                        <span>{tenant.tenantName}</span>
                        <Badge variant="outline" className="text-xs">
                          Current: {tenant.currentPlan}
                        </Badge>
                      </div>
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
                      <div className="flex flex-col">
                        <span className="font-medium">{plan.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {plan.monthlyLimit.toLocaleString()} tokens/month - ₹{plan.price}/month
                        </span>
                      </div>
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

      {/* Tenant Overview Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Tenants Token Overview</CardTitle>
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
                    <div className="text-xs text-muted-foreground">
                      {((tenant.usedThisMonth / tenant.monthlyLimit) * 100).toFixed(1)}% used
                    </div>
                  </div>
                )
              },
              {
                key: 'customTokens',
                label: 'Custom Tokens',
                mobileOrder: 4,
                render: (tenant) => (
                  <div className="flex items-center gap-1">
                    <Plus className="h-3 w-3 text-muted-foreground" />
                    {tenant.customTokens.toLocaleString()}
                  </div>
                )
              },
              {
                key: 'total',
                label: 'Total Available',
                mobileOrder: 5,
                render: (tenant) => (
                  <div className="font-medium">
                    {(tenant.monthlyLimit + tenant.customTokens).toLocaleString()}
                  </div>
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
    </div>
  )
}

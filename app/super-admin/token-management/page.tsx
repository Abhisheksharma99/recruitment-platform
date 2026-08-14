"use client"

import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'
import { Skeleton } from '@/components/ui/skeleton'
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
  Settings,
  Plus,
  RefreshCw,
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

  const PLAN_TONES: Record<string, StatusTone> = {
    free: 'neutral',
    starter: 'accent',
    professional: 'violet',
    enterprise: 'warning',
  }

  const getPlanBadge = (planId: string) => {
    const plan = TOKEN_PLANS.find(p => p.id === planId)
    if (!plan) return <StatusBadge tone="neutral" label={planId} />
    return <StatusBadge tone={PLAN_TONES[plan.id] ?? 'neutral'} label={plan.name} />
  }

  const getTenantName = (tenantId: string) => {
    const tenant = tenants.find(t => t.tenantId === tenantId)
    return tenant ? tenant.tenantName : 'Select tenant'
  }

  if (loading) {
    return (
      <div className="space-y-6 p-6">
        <div className="space-y-2">
          <Skeleton className="h-6 w-52" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-24 w-full rounded-lg" />
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-72 rounded-lg" />
          <Skeleton className="h-72 rounded-lg" />
        </div>
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    )
  }

  return (
 <div className="space-y-6 p-6">
 <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
 <h1 className="page-title">Token management</h1>
 <p className="text-meta text-muted-foreground mt-0.5">AI token usage and plan allocation across all tenants</p>
        </div>

        <Button onClick={loadData} variant="outline" className="h-8 text-[12.5px]">
 <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Refresh
        </Button>
      </div>

      {/* Platform token KPI strip */}
 <div className="grid grid-cols-1 sm:grid-cols-4 rounded-lg border bg-card divide-y divide-border sm:divide-y-0 sm:divide-x">
 <div className="px-4 py-3">
 <div className="table-header-micro text-faint">Tenants</div>
 <div className="text-xl font-semibold tabular-nums mt-1">{tenants.length}</div>
 <div className="text-meta text-muted-foreground">on the platform</div>
        </div>
 <div className="px-4 py-3">
 <div className="table-header-micro text-faint">Monthly allowance</div>
 <div className="text-xl font-semibold tabular-nums mt-1">
            {tenants.reduce((sum, t) => sum + t.monthlyLimit, 0).toLocaleString()}
          </div>
 <div className="text-meta text-muted-foreground">tokens across plans</div>
        </div>
 <div className="px-4 py-3">
 <div className="table-header-micro text-faint">Used this month</div>
 <div className="text-xl font-semibold tabular-nums mt-1">
            {tenants.reduce((sum, t) => sum + t.usedThisMonth, 0).toLocaleString()}
          </div>
 <div className="text-meta text-muted-foreground">of monthly allowance</div>
        </div>
 <div className="px-4 py-3">
 <div className="table-header-micro text-faint">Custom tokens</div>
 <div className="text-xl font-semibold tabular-nums mt-1">
            {tenants.reduce((sum, t) => sum + t.customTokens, 0).toLocaleString()}
          </div>
 <div className="text-meta text-muted-foreground">granted, never expire</div>
        </div>
      </div>

      {/* TODO(design): screen 39 also specifies a token alerts queue (Upsell / Watch / Past due / Anomaly)
          and a consumption-by-feature table — this page has no data source or actions for either. */}

      {/* Management Cards */}
 <div className="grid gap-6 md:grid-cols-2">
        <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">Add custom tokens</div>
 <CardContent className="space-y-4 p-4">
 <p className="text-meta text-muted-foreground">Add custom tokens to a tenant's account — these don't expire.</p>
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
 <p className="text-meta text-muted-foreground">
                Recommended increments: 10,000 | 25,000 | 50,000 | 100,000
              </p>
            </div>

            <Button
              onClick={handleAddCustomTokens}
              disabled={!selectedTenant || tokensToAdd <= 0}
 className="w-full h-8 text-[12.5px]"
            >
 <Plus className="h-3.5 w-3.5 mr-1.5" />
              Add {tokensToAdd.toLocaleString()} Tokens
            </Button>
          </CardContent>
        </Card>

        <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">Change plan</div>
 <CardContent className="space-y-4 p-4">
 <p className="text-meta text-muted-foreground">Update a tenant's subscription plan and monthly limit.</p>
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
 className="w-full h-8 text-[12.5px]"
            >
 <Settings className="h-3.5 w-3.5 mr-1.5" />
              Update Plan
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Tenant Overview Table */}
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">All tenants — token overview</div>
 <CardContent className="p-4">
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
 <div className="text-[12.5px] tabular-nums">
                      {tenant.usedThisMonth.toLocaleString()} / {tenant.monthlyLimit.toLocaleString()}
                    </div>
 <div className="w-full max-w-[160px] bg-muted rounded-full h-1.5">
                      <div
 className={`h-1.5 rounded-full transition-all duration-150 ${
                          (tenant.usedThisMonth / tenant.monthlyLimit) > 0.9
                            ? 'bg-destructive'
                            : (tenant.usedThisMonth / tenant.monthlyLimit) > 0.75
                              ? 'bg-warning'
                              : 'bg-primary'
                        }`}
                        style={{ width: `${Math.min((tenant.usedThisMonth / tenant.monthlyLimit) * 100, 100)}%` }}
                      />
                    </div>
 <div className="text-meta text-muted-foreground tabular-nums">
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
 <div className="flex items-center gap-1 tabular-nums">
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
 <div className="font-medium tabular-nums">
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

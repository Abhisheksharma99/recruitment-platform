"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger
} from "@/components/ui/responsive-modal"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DollarSign,
  Calendar,
  AlertTriangle,
  CheckCircle,
  Edit,
  Plus,
  CreditCard,
  Building2,
} from "lucide-react"
import { toast } from "sonner"
import { getAllCategories, getFeaturesByCategory } from "@/lib/features"

interface Subscription {
  id: string
  tenantId: string
  companyName: string
  plan: string
  status: string
  monthlyPrice: number
  nextBillingDate: string
  paymentStatus: string
  trialEndsAt?: string
  features: string[]
  usage: {
    users: number
    maxUsers: number
    jobs: number
    maxJobs: number
  }
}

const PLAN_META = [
  { id: "free", name: "Free", price: 0 },
  { id: "pro", name: "Pro", price: 299 },
  { id: "enterprise", name: "Enterprise", price: 999 },
]

export function SuperAdminSubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [planFilter, setPlanFilter] = useState("all")

  // Modal state
  const [editingSubscription, setEditingSubscription] = useState<Subscription | null>(null)
  const [editPlan, setEditPlan] = useState("")
  const [editFeatures, setEditFeatures] = useState<string[]>([])
  const [editFeaturesText, setEditFeaturesText] = useState("")
  const [saving, setSaving] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  // Feature selection modal state
  const [showFeatureModal, setShowFeatureModal] = useState(false)
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([])

  useEffect(() => {
    fetchSubscriptions()
  }, [])

  const fetchSubscriptions = async () => {
    try {
      const response = await fetch("/api/super-admin/subscriptions", {
        credentials: 'include'
      })
      const data = await response.json()
      setSubscriptions(data.subscriptions || [])
    } catch (error) {
      console.error("Failed to fetch subscriptions:", error)
      toast.error("Failed to load subscriptions")
    } finally {
      setLoading(false)
    }
  }

  const handleEditClick = (subscription: Subscription) => {
    setEditingSubscription(subscription)
    setEditPlan(subscription.plan)
    setEditFeatures(subscription.features)
    setEditFeaturesText(subscription.features.join(", "))
    setSelectedFeatures(subscription.features)
  }

  const handleCancelEdit = () => {
    setEditingSubscription(null)
    setEditPlan("")
    setEditFeatures([])
    setEditFeaturesText("")
    setSaving(false)
    setShowFeatureModal(false)
    setSelectedFeatures([])
  }

  const handleSaveChanges = async () => {
    if (!editingSubscription) return

    setSaving(true)
    try {
      // Parse features from text
      const featuresArray = editFeaturesText
        .split(",")
        .map(f => f.trim())
        .filter(f => f.length > 0)

      // Update subscription plan
      const response = await fetch(`/api/super-admin/subscriptions/${editingSubscription.tenantId}/plan`, {
        method: "PUT",
        credentials: 'include',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: editPlan,
          features: featuresArray
        }),
      })

      if (response.ok) {
        toast.success("Subscription updated successfully")
        // await fetchSubscriptions()
        handleCancelEdit()
      } else {
        const errorData = await response.json()
        toast.error(errorData.error || "Failed to update subscription")
      }
    } catch (error) {
      console.error("Failed to update subscription:", error)
      toast.error("Failed to update subscription")
    } finally {
      setSaving(false)
    }
  }

  // Get all available features organized by category
  const getAvailableFeatures = () => {
    const categories = getAllCategories()
    return categories.map(category => ({
      category,
      features: getFeaturesByCategory(category)
    }))
  }

  const handleFeatureToggle = (featureId: string) => {
    setSelectedFeatures(prev =>
      prev.includes(featureId)
        ? prev.filter(f => f !== featureId)
        : [...prev, featureId]
    )
  }

  const handleAddFeatures = () => {
    const featuresText = selectedFeatures.join(", ")
    setEditFeaturesText(featuresText)
    setIsDirty(true);
    setShowFeatureModal(false)
  }

  const handleSelectAllCategory = (category: string) => {
    const categoryFeatures = getFeaturesByCategory(category).map(f => f.id)
    const allCategorySelected = categoryFeatures.every(featureId => selectedFeatures.includes(featureId))

    if (allCategorySelected) {
      // Deselect all features in this category
      setSelectedFeatures(prev => prev.filter(featureId => !categoryFeatures.includes(featureId)))
    } else {
      // Select all features in this category
      setSelectedFeatures(prev => {
        const newFeatures = [...prev]
        categoryFeatures.forEach(featureId => {
          if (!newFeatures.includes(featureId)) {
            newFeatures.push(featureId)
          }
        })
        return newFeatures
      })
    }
  }

  const isCategoryAllSelected = (category: string) => {
    const categoryFeatures = getFeaturesByCategory(category).map(f => f.id)
    return categoryFeatures.length > 0 && categoryFeatures.every(featureId => selectedFeatures.includes(featureId))
  }

  const isCategoryPartiallySelected = (category: string) => {
    const categoryFeatures = getFeaturesByCategory(category).map(f => f.id)
    const selectedCount = categoryFeatures.filter(featureId => selectedFeatures.includes(featureId)).length
    return selectedCount > 0 && selectedCount < categoryFeatures.length
  }

  const filteredSubscriptions = subscriptions.filter((sub) => {
    const matchesSearch = sub.companyName?.toLowerCase().includes(searchTerm?.toLowerCase())
    const matchesStatus = statusFilter === "all" || sub.status === statusFilter
    const matchesPlan = planFilter === "all" || sub.plan === planFilter
    return matchesSearch && matchesStatus && matchesPlan
  })

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <StatusBadge tone="success" label="Active" />
      case "trial":
        return <StatusBadge tone="accent" label="Trial" />
      case "suspended":
        return <StatusBadge tone="danger" label="Suspended" />
      case "cancelled":
        return <StatusBadge tone="neutral" label="Cancelled" />
      default:
        return <StatusBadge tone="neutral" label={status} />
    }
  }

  const getPlanBadge = (plan: string) => {
    const tones = {
      free: "neutral",
      pro: "accent",
      enterprise: "violet",
    } as const
    return <StatusBadge tone={tones[plan as keyof typeof tones] || "neutral"} label={plan.charAt(0).toUpperCase() + plan.slice(1)} />
  }

  const getPaymentStatusIcon = (status: string) => {
    switch (status) {
      case "paid":
        return <CheckCircle className="h-3.5 w-3.5 text-success" />
      case "overdue":
        return <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
      case "trial":
        return <Calendar className="h-3.5 w-3.5 text-primary" />
      default:
        return <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
    }
  }

  const usageBarColor = (ratio: number) =>
    ratio > 0.9 ? "bg-destructive" : ratio > 0.75 ? "bg-warning" : "bg-primary"

  // Plan overview derived from the subscriptions already fetched — no extra API calls
  const planStats = PLAN_META.map((plan) => {
    const subs = subscriptions.filter((s) => s.plan === plan.id)
    return {
      ...plan,
      tenants: subs.length,
      mrr: subs.reduce((sum, s) => sum + s.monthlyPrice, 0),
    }
  })
  const mostPopularPlanId = planStats.reduce(
    (top, p) => (p.tenants > top.tenants ? p : top),
    planStats[0]
  )?.id

  if (loading) {
    return (
      <div className="space-y-5 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-20 w-full rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
        </div>
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title text-foreground">Subscription Management</h1>
          <p className="text-meta text-muted-foreground mt-0.5">Billing and subscription plans across all tenants</p>
        </div>
        <Button className="h-8 text-[12.5px]">
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          Create Custom Plan
        </Button>
      </div>

      {/* Revenue KPI strip */}
      <div className="rounded-lg border bg-card shadow-card grid grid-cols-2 md:grid-cols-4 divide-x divide-border-subtle max-md:divide-x-0">
        <div className="px-4 py-3">
          <div className="table-header-micro text-faint">Monthly revenue</div>
          <div className="text-xl font-semibold text-foreground mt-0.5">
            ${subscriptions.reduce((sum, sub) => sum + sub.monthlyPrice, 0).toLocaleString()}
          </div>
          <div className="text-meta text-muted-foreground">across {subscriptions.length} tenants</div>
        </div>
        <div className="px-4 py-3">
          <div className="table-header-micro text-faint">Active subscriptions</div>
          <div className="text-xl font-semibold text-foreground mt-0.5">
            {subscriptions.filter((s) => s.status === "active").length}
          </div>
          <div className="text-meta text-muted-foreground">paying tenants</div>
        </div>
        <div className="px-4 py-3">
          <div className="table-header-micro text-faint">Trial accounts</div>
          <div className="text-xl font-semibold text-foreground mt-0.5">
            {subscriptions.filter((s) => s.status === "trial").length}
          </div>
          <div className="text-meta text-muted-foreground">in evaluation</div>
        </div>
        <div className="px-4 py-3">
          <div className="table-header-micro text-faint">Overdue payments</div>
          <div className="text-xl font-semibold text-foreground mt-0.5">
            {subscriptions.filter((s) => s.paymentStatus === "overdue").length}
          </div>
          <div className="text-meta text-muted-foreground">need follow-up</div>
        </div>
      </div>

      {/* Plan cards */}
      {/* TODO(design): token allowance per plan not available on subscription data */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {planStats.map((plan) => (
          <div key={plan.id} className="rounded-lg border bg-card shadow-card p-4">
            <div className="flex items-center justify-between">
              <div className="section-header text-foreground">{plan.name}</div>
              {plan.id === mostPopularPlanId && plan.tenants > 0 && (
                <StatusBadge tone="accent" label="Most popular" />
              )}
            </div>
            <div className="mt-2 flex items-baseline gap-1">
              <span className="text-xl font-semibold text-foreground">${plan.price}</span>
              <span className="text-meta text-muted-foreground">/mo</span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-3">
              <div>
                <div className="table-header-micro text-faint">Tenants</div>
                <div className="text-sm font-medium text-foreground">{plan.tenants}</div>
              </div>
              <div className="text-right">
                <div className="table-header-micro text-faint">MRR</div>
                <div className="text-sm font-medium text-foreground">${plan.mrr.toLocaleString()}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Input
            placeholder="Search subscriptions..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-8 rounded-md text-[12.5px]"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40 h-8 rounded-md text-[12.5px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="trial">Trial</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        <Select value={planFilter} onValueChange={setPlanFilter}>
          <SelectTrigger className="w-40 h-8 rounded-md text-[12.5px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Plans</SelectItem>
            <SelectItem value="free">Free</SelectItem>
            <SelectItem value="pro">Pro</SelectItem>
            <SelectItem value="enterprise">Enterprise</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Subscriptions table */}
      {filteredSubscriptions.length > 0 && (
        <div className="rounded-lg border bg-card shadow-card overflow-x-auto">
          <table className="w-full min-w-[880px]">
            <thead>
              <tr className="bg-surface-subtle">
                <th className="table-header-micro text-faint text-left px-4 py-2.5">Tenant</th>
                <th className="table-header-micro text-faint text-left px-4 py-2.5">Plan</th>
                <th className="table-header-micro text-faint text-left px-4 py-2.5">Status</th>
                <th className="table-header-micro text-faint text-left px-4 py-2.5">Users</th>
                <th className="table-header-micro text-faint text-left px-4 py-2.5">Jobs</th>
                <th className="table-header-micro text-faint text-right px-4 py-2.5">MRR</th>
                <th className="table-header-micro text-faint text-right px-4 py-2.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredSubscriptions.map((subscription) => (
                <tr key={subscription.id} className="hover:bg-surface-subtle transition-colors duration-150">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                        <Building2 className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-foreground truncate">{subscription.companyName}</div>
                        <div className="text-meta text-muted-foreground">
                          Next billing {new Date(subscription.nextBillingDate).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">{getPlanBadge(subscription.plan)}</td>
                  <td className="px-4 py-2.5">{getStatusBadge(subscription.status)}</td>
                  <td className="px-4 py-2.5">
                    <div className="w-28">
                      <div className="flex justify-between text-meta text-muted-foreground">
                        <span>{subscription.usage.users}/{subscription.usage.maxUsers}</span>
                      </div>
                      <div className="w-full bg-surface-subtle rounded-full h-1.5 mt-1">
                        <div
                          className={`h-1.5 rounded-full ${usageBarColor(subscription.usage.users / subscription.usage.maxUsers)}`}
                          style={{ width: `${Math.min((subscription.usage.users / subscription.usage.maxUsers) * 100, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="w-28">
                      <div className="flex justify-between text-meta text-muted-foreground">
                        <span>{subscription.usage.jobs}/{subscription.usage.maxJobs}</span>
                      </div>
                      <div className="w-full bg-surface-subtle rounded-full h-1.5 mt-1">
                        <div
                          className={`h-1.5 rounded-full ${usageBarColor(subscription.usage.jobs / subscription.usage.maxJobs)}`}
                          style={{ width: `${Math.min((subscription.usage.jobs / subscription.usage.maxJobs) * 100, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                      {getPaymentStatusIcon(subscription.paymentStatus)}
                      ${subscription.monthlyPrice}/mo
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <ResponsiveModal>
                      <ResponsiveModalTrigger asChild>
                        <Button variant="outline" size="sm" className="h-8 text-[12.5px]" onClick={() => handleEditClick(subscription)}>
                          <Edit className="h-3.5 w-3.5 mr-1.5" />
                          Edit Plan
                        </Button>
                      </ResponsiveModalTrigger>
                      <ResponsiveModalContent className="max-w-md">
                        <ResponsiveModalHeader>
                          <ResponsiveModalTitle>Edit Subscription Plan</ResponsiveModalTitle>
                        </ResponsiveModalHeader>
                        {editingSubscription && (
                          <div className="space-y-4">
                            <div>
                              <Label>Company</Label>
                              <Input value={editingSubscription.companyName} disabled className="rounded-md" />
                            </div>
                            <div>
                              <Label>Subscription Plan</Label>
                              <Select value={editPlan} onValueChange={(value) => { setEditPlan(value); setIsDirty(true); }}>
                                <SelectTrigger className="rounded-md">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="free">Free - $0/mo</SelectItem>
                                  <SelectItem value="pro">Pro - $299/mo</SelectItem>
                                  <SelectItem value="enterprise">Enterprise - $999/mo</SelectItem>
                                </SelectContent>
                              </Select>
                              <p className="text-meta text-muted-foreground mt-1">
                                Current: {editingSubscription.plan.toUpperCase()} - ${editingSubscription.monthlyPrice}/mo
                              </p>
                            </div>

                            <div>
                              <div className="flex justify-between items-center mb-2">
                                <Label>Features (comma-separated)</Label>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 text-[12.5px]"
                                  onClick={() => setShowFeatureModal(true)}
                                >
                                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                                  Add Features
                                </Button>
                              </div>
                              <Textarea
                                value={editFeaturesText}
                                onChange={(e) => setEditFeaturesText(e.target.value)}
                                placeholder="basic-matching, ai-matching, video-interviews..."
                                className="min-h-[100px] rounded-md"
                                disabled
                              />
                              <p className="text-meta text-muted-foreground mt-1">
                                Available features vary by plan. Invalid features will be filtered out.
                              </p>
                            </div>

                            <div className="flex justify-end space-x-2 pt-4 border-t">
                              <Button variant="outline" className="h-8 text-[12.5px]" onClick={handleCancelEdit} disabled={saving}>
                                Cancel
                              </Button>
                              <Button className="h-8 text-[12.5px]" onClick={handleSaveChanges} disabled={saving || !isDirty}>
                                {saving ? "Saving..." : "Save Changes"}
                              </Button>
                            </div>
                          </div>
                        )}
                      </ResponsiveModalContent>
                    </ResponsiveModal>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filteredSubscriptions.length === 0 && (
        <div className="rounded-lg border bg-card shadow-card p-12 text-center">
          <DollarSign className="h-8 w-8 text-faint mx-auto mb-3" />
          <h3 className="section-header text-foreground mb-1">No subscriptions found</h3>
          <p className="text-meta text-muted-foreground mb-4">No subscriptions match your current filters — adjust the search or filters to see more.</p>
          <Button variant="outline" className="h-8 text-[12.5px]" onClick={() => { setSearchTerm(""); setStatusFilter("all"); setPlanFilter("all"); }}>
            Clear filters
          </Button>
        </div>
      )}

      {/* Feature Selection Modal */}
      <ResponsiveModal open={showFeatureModal} onOpenChange={setShowFeatureModal}>
        <ResponsiveModalContent className="max-w-2xl">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle>Select Features</ResponsiveModalTitle>
          </ResponsiveModalHeader>
          <div className="grid gap-4 py-4">
            <div className="text-meta text-muted-foreground">
              Select the features to enable for this tenant. Features will be filtered based on the selected plan.
            </div>
            <div className="space-y-6 max-h-96 overflow-y-auto pr-2">
              {getAvailableFeatures().map(({ category, features }) => (
                <div key={category} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <Checkbox
                        id={`category-${category}`}
                        checked={isCategoryAllSelected(category)}
                        onCheckedChange={() => handleSelectAllCategory(category)}
                        className={isCategoryPartiallySelected(category) ? "data-[state=checked]:bg-primary" : ""}
                      />
                      <Label
                        htmlFor={`category-${category}`}
                        className="section-header text-foreground cursor-pointer"
                      >
                        {category}
                      </Label>
                    </div>
                    <Badge variant="outline" className="text-xs rounded-[5px]">
                      {features.length} features
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    {features.map((feature) => (
                      <div key={feature.id} className="flex items-start space-x-3 p-3 border rounded-md">
                        <Checkbox
                          id={feature.id}
                          checked={selectedFeatures.includes(feature.id)}
                          onCheckedChange={() => handleFeatureToggle(feature.id)}
                        />
                        <div className="flex-1 min-w-0">
                          <Label htmlFor={feature.id} className="text-sm font-medium cursor-pointer">
                            {feature.name}
                          </Label>
                          <p className="text-meta text-muted-foreground mt-1">
                            {feature.description}
                          </p>
                          <div className="flex items-center mt-2 space-x-2">
                            <StatusBadge
                              tone={
                                feature.requiredTier === 'free'
                                  ? 'success'
                                  : feature.requiredTier === 'pro'
                                  ? 'accent'
                                  : 'violet'
                              }
                              label={feature.requiredTier.toUpperCase()}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end space-x-2 pt-4 border-t">
            <Button variant="outline" className="h-8 text-[12.5px]" onClick={() => setShowFeatureModal(false)}>
              Cancel
            </Button>
            <Button className="h-8 text-[12.5px]" onClick={handleAddFeatures}>
              Add Selected Features
            </Button>
          </div>
        </ResponsiveModalContent>
      </ResponsiveModal>
    </div>
  )
}

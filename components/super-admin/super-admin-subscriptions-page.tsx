"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
  TrendingUp,
  Users,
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
        return <Badge className="bg-green-100 text-green-800">Active</Badge>
      case "trial":
        return <Badge className="bg-blue-100 text-blue-800">Trial</Badge>
      case "suspended":
        return <Badge className="bg-red-100 text-red-800">Suspended</Badge>
      case "cancelled":
        return <Badge className="bg-gray-100 text-gray-800">Cancelled</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>
    }
  }

  const getPlanBadge = (plan: string) => {
    const colors = {
      free: "bg-gray-100 text-gray-800",
      pro: "bg-blue-100 text-blue-800",
      enterprise: "bg-purple-100 text-purple-800",
    }
    return <Badge className={colors[plan as keyof typeof colors] || colors.free}>{plan.toUpperCase()}</Badge>
  }

  const getPaymentStatusIcon = (status: string) => {
    switch (status) {
      case "paid":
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case "overdue":
        return <AlertTriangle className="h-4 w-4 text-red-600" />
      case "trial":
        return <Calendar className="h-4 w-4 text-blue-600" />
      default:
        return <CreditCard className="h-4 w-4 text-gray-600" />
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Subscription Management</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage billing and subscription plans for all tenants</p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Create Custom Plan
        </Button>
      </div>

      {/* Revenue Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <DollarSign className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Monthly Revenue</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  ${subscriptions.reduce((sum, sub) => sum + sub.monthlyPrice, 0).toLocaleString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <TrendingUp className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Subscriptions</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {subscriptions.filter((s) => s.status === "active").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Trial Accounts</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {subscriptions.filter((s) => s.status === "trial").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <AlertTriangle className="h-8 w-8 text-red-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Overdue Payments</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {subscriptions.filter((s) => s.paymentStatus === "overdue").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-4">
            <div className="relative flex-1">
              <Input
                placeholder="Search subscriptions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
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
              <SelectTrigger className="w-40">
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
        </CardContent>
      </Card>

      {/* Subscriptions List */}
      <div className="space-y-4">
        {filteredSubscriptions.map((subscription) => (
          <Card key={subscription.id}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <Building2 className="h-10 w-10 text-gray-400" />
                  <div>
                    <h3 className="text-lg font-semibold">{subscription.companyName}</h3>
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <div className="flex items-center">
                        <Users className="h-4 w-4 mr-1" />
                        {subscription.usage.users}/{subscription.usage.maxUsers} users
                      </div>
                      <div className="flex items-center">
                        <Calendar className="h-4 w-4 mr-1" />
                        Next billing: {new Date(subscription.nextBillingDate).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <div className="flex items-center space-x-2">
                      {getStatusBadge(subscription.status)}
                      {getPlanBadge(subscription.plan)}
                    </div>
                    <div className="flex items-center mt-1 text-sm text-gray-600">
                      {getPaymentStatusIcon(subscription.paymentStatus)}
                      <span className="ml-1">${subscription.monthlyPrice}/mo</span>
                    </div>
                  </div>

                  <ResponsiveModal>
                    <ResponsiveModalTrigger asChild>
                      <Button variant="outline" size="sm" onClick={() => handleEditClick(subscription)}>
                        <Edit className="h-4 w-4 mr-2" />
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
                            <Input value={editingSubscription.companyName} disabled />
                          </div>
                          <div>
                            <Label>Subscription Plan</Label>
                            <Select value={editPlan} onValueChange={(value) => { setEditPlan(value); setIsDirty(true); }}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="free">Free - $0/mo</SelectItem>
                                <SelectItem value="pro">Pro - $299/mo</SelectItem>
                                <SelectItem value="enterprise">Enterprise - $999/mo</SelectItem>
                              </SelectContent>
                            </Select>
                            <p className="text-sm text-gray-500 mt-1">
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
                                onClick={() => setShowFeatureModal(true)}
                              >
                                <Plus className="h-4 w-4 mr-2" />
                                Add Features
                              </Button>
                            </div>
                            <Textarea
                              value={editFeaturesText}
                              onChange={(e) => setEditFeaturesText(e.target.value)}
                              placeholder="basic-matching, ai-matching, video-interviews..."
                              className="min-h-[100px]"
                              disabled
                            />
                            <p className="text-sm text-gray-500 mt-1">
                              Available features vary by plan. Invalid features will be filtered out.
                            </p>
                          </div>
                          
                          <div className="flex justify-end space-x-2 pt-4 border-t">
                            <Button variant="outline" onClick={handleCancelEdit} disabled={saving}>
                              Cancel
                            </Button>
                            <Button onClick={handleSaveChanges} disabled={saving || !isDirty}>
                              {saving ? "Saving..." : "Save Changes"}
                            </Button>
                          </div>
                        </div>
                      )}
                    </ResponsiveModalContent>
                  </ResponsiveModal>
                </div>
              </div>

              {/* Usage Progress */}
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-sm">
                    <span>Users</span>
                    <span>
                      {subscription.usage.users}/{subscription.usage.maxUsers}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div
                      className="bg-blue-600 h-2 rounded-full"
                      style={{ width: `${(subscription.usage.users / subscription.usage.maxUsers) * 100}%` }}
                    ></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm">
                    <span>Jobs</span>
                    <span>
                      {subscription.usage.jobs}/{subscription.usage.maxJobs}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div
                      className="bg-green-600 h-2 rounded-full"
                      style={{ width: `${(subscription.usage.jobs / subscription.usage.maxJobs) * 100}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredSubscriptions.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <DollarSign className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No subscriptions found</h3>
            <p className="text-gray-600">No subscriptions match your current filters.</p>
          </CardContent>
        </Card>
      )}

      {/* Feature Selection Modal */}
      <ResponsiveModal open={showFeatureModal} onOpenChange={setShowFeatureModal}>
        <ResponsiveModalContent className="max-w-2xl">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle>Select Features</ResponsiveModalTitle>
          </ResponsiveModalHeader>
          <div className="grid gap-4 py-4">
            <div className="text-sm text-gray-600">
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
                        className={isCategoryPartiallySelected(category) ? "data-[state=checked]:bg-blue-500" : ""}
                      />
                      <Label 
                        htmlFor={`category-${category}`} 
                        className="text-lg font-semibold text-gray-900 dark:text-white cursor-pointer"
                      >
                        {category}
                      </Label>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {features.length} features
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    {features.map((feature) => (
                      <div key={feature.id} className="flex items-start space-x-3 p-3 border rounded-lg">
                        <Checkbox
                          id={feature.id}
                          checked={selectedFeatures.includes(feature.id)}
                          onCheckedChange={() => handleFeatureToggle(feature.id)}
                        />
                        <div className="flex-1 min-w-0">
                          <Label htmlFor={feature.id} className="text-sm font-medium cursor-pointer">
                            {feature.name}
                          </Label>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {feature.description}
                          </p>
                          <div className="flex items-center mt-2 space-x-2">
                            <Badge
                              variant="outline"
                              className={
                                feature.requiredTier === 'free'
                                  ? 'bg-green-50 text-green-700 border-green-200'
                                  : feature.requiredTier === 'pro'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-purple-50 text-purple-700 border-purple-200'
                              }
                            >
                              {feature.requiredTier.toUpperCase()}
                            </Badge>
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
            <Button variant="outline" onClick={() => setShowFeatureModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddFeatures}>
              Add Selected Features
            </Button>
          </div>
        </ResponsiveModalContent>
      </ResponsiveModal>
    </div>
  )
}

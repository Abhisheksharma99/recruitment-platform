"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  CreditCard,
  Plus,
  Edit2,
  Trash2,
  Building2,
  DollarSign,
  Layers,
  Calendar,
  CheckCircle2,
  AlertCircle
} from "lucide-react"
import { format } from "date-fns"
import { toast } from "sonner"
import { ALL_FEATURES, FeatureCategory } from "@/lib/features/feature-definitions"

interface CustomPlan {
  id: string
  name: string
  description?: string
  price: number
  billingCycle: string
  features: string[]
  limits: any
  isActive: boolean
  tenantId?: string
  tenantName?: string
  createdAt: string
  updatedAt: string
  createdBy: string
}

interface Tenant {
  id: string
  companyName: string
  email: string
  plan: string
  isActive: boolean
}

export function CustomPlansPanel() {
  const [customPlans, setCustomPlans] = useState<CustomPlan[]>([])
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [showAssignDialog, setShowAssignDialog] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<CustomPlan | null>(null)

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    billingCycle: "monthly",
    features: [] as string[],
    limits: {
      maxUsers: "",
      maxJobs: "",
      maxApplications: ""
    },
    tenantId: "",
    isActive: true
  })

  useEffect(() => {
    fetchCustomPlans()
    fetchTenants()
  }, [])

  const fetchCustomPlans = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/super-admin/custom-plans", {
        credentials: 'include'
      })
      const data = await response.json()
      setCustomPlans(data.customPlans)
    } catch (error) {
      console.error("Failed to fetch custom plans:", error)
      toast.error("Failed to load custom plans")
    } finally {
      setLoading(false)
    }
  }

  const fetchTenants = async () => {
    try {
      const response = await fetch("/api/super-admin/tenants?limit=1000", {
        credentials: 'include'
      })
      const data = await response.json()
      setTenants(data.tenants)
    } catch (error) {
      console.error("Failed to fetch tenants:", error)
    }
  }

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      price: "",
      billingCycle: "monthly",
      features: [],
      limits: {
        maxUsers: "",
        maxJobs: "",
        maxApplications: ""
      },
      tenantId: "",
      isActive: true
    })
  }

  const handleCreate = async () => {
    if (!formData.name || !formData.price) {
      toast.error("Please fill in all required fields")
      return
    }

    try {
      const response = await fetch("/api/super-admin/custom-plans", {
        credentials: 'include',
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description,
          price: parseFloat(formData.price),
          billingCycle: formData.billingCycle,
          features: formData.features,
          limits: formData.limits,
          tenantId: formData.tenantId && formData.tenantId !== "no-tenant" ? formData.tenantId : null,
          isActive: formData.isActive
        })
      })

      const data = await response.json()

      if (response.ok) {
        toast.success("Custom plan created successfully")
        setShowCreateDialog(false)
        resetForm()
        fetchCustomPlans()
      } else {
        toast.error(data.error || "Failed to create custom plan")
      }
    } catch (error) {
      console.error("Create error:", error)
      toast.error("Failed to create custom plan")
    }
  }

  const handleEdit = async () => {
    if (!selectedPlan) return

    try {
      const response = await fetch("/api/super-admin/custom-plans", {
        credentials: 'include',
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedPlan.id,
          name: formData.name,
          description: formData.description,
          price: parseFloat(formData.price),
          billingCycle: formData.billingCycle,
          features: formData.features,
          limits: formData.limits,
          isActive: formData.isActive
        })
      })

      const data = await response.json()

      if (response.ok) {
        toast.success("Custom plan updated successfully")
        setShowEditDialog(false)
        setSelectedPlan(null)
        resetForm()
        fetchCustomPlans()
      } else {
        toast.error(data.error || "Failed to update custom plan")
      }
    } catch (error) {
      console.error("Update error:", error)
      toast.error("Failed to update custom plan")
    }
  }

  const handleDelete = async (planId: string, planName: string) => {
    if (!confirm(`Are you sure you want to delete the plan "${planName}"?`)) {
      return
    }

    try {
      const response = await fetch(`/api/super-admin/custom-plans?planId=${planId}`, {
        method: "DELETE",
        credentials: 'include'
      })

      if (response.ok) {
        toast.success("Custom plan deleted successfully")
        fetchCustomPlans()
      } else {
        const data = await response.json()
        toast.error(data.error || "Failed to delete custom plan")
      }
    } catch (error) {
      console.error("Delete error:", error)
      toast.error("Failed to delete custom plan")
    }
  }

  const handleAssignPlan = async () => {
    if (!selectedPlan || !formData.tenantId) {
      toast.error("Please select a tenant")
      return
    }

    try {
      const response = await fetch("/api/super-admin/custom-plans/assign", {
        credentials: 'include',
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedPlan.id,
          tenantId: formData.tenantId
        })
      })

      const data = await response.json()

      if (response.ok) {
        toast.success("Custom plan assigned successfully")
        setShowAssignDialog(false)
        setSelectedPlan(null)
        resetForm()
        fetchCustomPlans()
      } else {
        toast.error(data.error || "Failed to assign custom plan")
      }
    } catch (error) {
      console.error("Assign error:", error)
      toast.error("Failed to assign custom plan")
    }
  }

  const openEditDialog = (plan: CustomPlan) => {
    setSelectedPlan(plan)
    setFormData({
      name: plan.name,
      description: plan.description || "",
      price: plan.price.toString(),
      billingCycle: plan.billingCycle,
      features: plan.features || [],
      limits: plan.limits || { maxUsers: "", maxJobs: "", maxApplications: "" },
      tenantId: plan.tenantId || "",
      isActive: plan.isActive
    })
    setShowEditDialog(true)
  }

  const openAssignDialog = (plan: CustomPlan) => {
    setSelectedPlan(plan)
    setFormData({ ...formData, tenantId: "" })
    setShowAssignDialog(true)
  }

  const groupFeaturesByCategory = () => {
    const grouped: Record<string, typeof ALL_FEATURES> = {}
    ALL_FEATURES.forEach(feature => {
      if (!grouped[feature.category]) {
        grouped[feature.category] = []
      }
      grouped[feature.category].push(feature)
    })
    return grouped
  }

  const toggleFeature = (featureId: string) => {
    setFormData(prev => ({
      ...prev,
      features: prev.features.includes(featureId)
        ? prev.features.filter(id => id !== featureId)
        : [...prev.features, featureId]
    }))
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
            Custom Plans
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Create and manage custom subscription plans for specific tenants
          </p>
        </div>
        <Button onClick={() => { resetForm(); setShowCreateDialog(true) }}>
          <Plus className="h-4 w-4 mr-2" />
          Create Custom Plan
        </Button>
      </div>

      {/* Custom Plans List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : customPlans.length === 0 ? (
          <Card className="col-span-full">
            <CardContent className="p-12 text-center">
              <CreditCard className="h-12 w-12 mx-auto mb-4 text-gray-400" />
              <p className="text-gray-500">No custom plans created yet</p>
              <Button
                onClick={() => { resetForm(); setShowCreateDialog(true) }}
                variant="outline"
                className="mt-4"
              >
                Create Your First Plan
              </Button>
            </CardContent>
          </Card>
        ) : (
          customPlans.map((plan) => (
            <Card key={plan.id} className={!plan.isActive ? "opacity-60" : ""}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="flex items-center space-x-2">
                      <span>{plan.name}</span>
                      {!plan.isActive && (
                        <Badge variant="secondary">Inactive</Badge>
                      )}
                    </CardTitle>
                    {plan.description && (
                      <CardDescription className="mt-2">
                        {plan.description}
                      </CardDescription>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-baseline space-x-2">
                  <DollarSign className="h-6 w-6 text-green-600" />
                  <span className="text-3xl font-bold">${plan.price}</span>
                  <span className="text-gray-600">/{plan.billingCycle}</span>
                </div>

                {plan.tenantName && (
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <Building2 className="h-4 w-4" />
                    <span>{plan.tenantName}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center space-x-2 text-sm">
                    <Layers className="h-4 w-4 text-gray-600" />
                    <span className="font-medium">{plan.features.length} features included</span>
                  </div>

                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <Calendar className="h-4 w-4" />
                    <span>Created {format(new Date(plan.createdAt), "PP")}</span>
                  </div>
                </div>

                <div className="flex items-center space-x-2 pt-4 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditDialog(plan)}
                  >
                    <Edit2 className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openAssignDialog(plan)}
                  >
                    <Building2 className="h-4 w-4 mr-2" />
                    Assign
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(plan.id, plan.name)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Custom Plan</DialogTitle>
            <DialogDescription>
              Configure a custom subscription plan for a specific tenant or as a template
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">Plan Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Enterprise Plus"
                />
              </div>

              <div>
                <Label htmlFor="price">Price *</Label>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="99.99"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of this custom plan"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="billingCycle">Billing Cycle *</Label>
                <Select
                  value={formData.billingCycle}
                  onValueChange={(value) => setFormData({ ...formData, billingCycle: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="annual">Annual</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="tenant">Assign to Tenant (Optional)</Label>
                <Select
                  value={formData.tenantId}
                  onValueChange={(value) => setFormData({ ...formData, tenantId: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select tenant" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="no-tenant">No tenant (template)</SelectItem>
                    {tenants.map((tenant) => (
                      <SelectItem key={tenant.id} value={tenant.id}>
                        {tenant.companyName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="mb-3 block">Features to Include</Label>
              <div className="border rounded-lg p-4 max-h-60 overflow-y-auto space-y-4">
                {Object.entries(groupFeaturesByCategory()).map(([category, features]) => (
                  <div key={category}>
                    <h4 className="font-medium text-sm mb-2">{category}</h4>
                    <div className="space-y-2">
                      {features.map((feature) => (
                        <div key={feature.id} className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id={`feature-${feature.id}`}
                            checked={formData.features.includes(feature.id)}
                            onChange={() => toggleFeature(feature.id)}
                            className="rounded"
                          />
                          <label
                            htmlFor={`feature-${feature.id}`}
                            className="text-sm cursor-pointer flex-1"
                          >
                            {feature.name}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-600 mt-2">
                {formData.features.length} features selected
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate}>
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Create Plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Custom Plan</DialogTitle>
            <DialogDescription>
              Update the details of this custom plan
            </DialogDescription>
          </DialogHeader>

          {/* Same form fields as Create Dialog */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-name">Plan Name *</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div>
                <Label htmlFor="edit-price">Price *</Label>
                <Input
                  id="edit-price"
                  type="number"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              />
            </div>

            <div>
              <Label htmlFor="edit-billingCycle">Billing Cycle *</Label>
              <Select
                value={formData.billingCycle}
                onValueChange={(value) => setFormData({ ...formData, billingCycle: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="edit-isActive"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                className="rounded"
              />
              <Label htmlFor="edit-isActive">Plan is active</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleEdit}>
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Update Plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Custom Plan</DialogTitle>
            <DialogDescription>
              {selectedPlan && `Assign "${selectedPlan.name}" to a tenant`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {selectedPlan && (
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <p className="font-medium">{selectedPlan.name}</p>
                <p className="text-2xl font-bold">${selectedPlan.price}/{selectedPlan.billingCycle}</p>
                <p className="text-sm text-gray-600 mt-2">
                  {selectedPlan.features.length} features included
                </p>
              </div>
            )}

            <div>
              <Label htmlFor="assign-tenant">Select Tenant *</Label>
              <Select
                value={formData.tenantId}
                onValueChange={(value) => setFormData({ ...formData, tenantId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select tenant" />
                </SelectTrigger>
                <SelectContent>
                  {tenants.filter(t => t.isActive).map((tenant) => (
                    <SelectItem key={tenant.id} value={tenant.id}>
                      {tenant.companyName} - Current plan: {tenant.plan}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssignDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleAssignPlan}>
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Assign Plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

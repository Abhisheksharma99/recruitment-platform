"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Building2, ArrowLeft, Users, UserPlus, X, Settings, CreditCard, BarChart3, Zap } from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"

interface TenantFormData {
  companyName: string
  adminName: string
  adminEmail: string
  plan: string
  industry: string
  location: string
  website: string
  description: string
  customBranding: boolean
  recruiters: string[]
  candidates: string[]
  featuresEnabled: string[]
  maxUsers: number
  maxJobs: number
  subscriptionStatus: string
  paymentStatus: string
  monthlyPrice: number
  nextBillingDate: string
  trialEndsAt?: string
}

interface UsageData {
  activeUsers: number
  jobsPosted: number
  testsAssigned: number
  storageUsed: string
}

const availableFeatures = [
  { id: "basic-matching", label: "Basic Candidate Matching", description: "Standard candidate search and filtering" },
  { id: "ai-matching", label: "AI-Powered Matching", description: "Advanced AI algorithms for candidate matching" },
  { id: "video-interviews", label: "Video Interviews", description: "Integrated video interview scheduling and recording" },
  { id: "advanced-analytics", label: "Advanced Analytics", description: "Detailed reports and insights" },
  { id: "custom-integrations", label: "Custom Integrations", description: "API access and custom integrations" },
  { id: "white-label", label: "White-label Branding", description: "Custom branding and domain" },
  { id: "sso", label: "Single Sign-On", description: "SAML/OAuth SSO integration" },
  { id: "bulk-import", label: "Bulk Import/Export", description: "Import/export candidates and jobs in bulk" },
]

export function SuperAdminCreateTenantPage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(false)
  const [fetchingData, setFetchingData] = useState(false)
  const [newRecruiter, setNewRecruiter] = useState("")
  const [newCandidate, setNewCandidate] = useState("")
  const [usageData, setUsageData] = useState<UsageData>({
    activeUsers: 0,
    jobsPosted: 0,
    testsAssigned: 0,
    storageUsed: "0MB"
  })

  const [formData, setFormData] = useState<TenantFormData>({
    companyName: "",
    adminName: "",
    adminEmail: "",
    plan: "free",
    industry: "",
    location: "",
    website: "",
    description: "",
    customBranding: false,
    recruiters: [],
    candidates: [],
    featuresEnabled: ["basic-matching"],
    maxUsers: 10,
    maxJobs: 5,
    subscriptionStatus: "active",
    paymentStatus: "free",
    monthlyPrice: 0,
    nextBillingDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  })

  // Determine if we're in edit mode
  const isEditMode = !!params?.id
  const tenantId = params?.id as string

  // Fetch tenant data if in edit mode
  useEffect(() => {
    if (isEditMode && tenantId) {
      console.log("Edit mode detected, fetching data for tenant:", tenantId)
      fetchTenantData(tenantId)
    }
  }, [isEditMode, tenantId])

  // Update features and limits when plan changes
  useEffect(() => {
    const planConfigs = {
      free: { 
        features: ["basic-matching"], 
        maxUsers: 10, 
        maxJobs: 5, 
        price: 0,
        paymentStatus: "free"
      },
      pro: { 
        features: ["basic-matching", "ai-matching", "video-interviews", "advanced-analytics"], 
        maxUsers: 100, 
        maxJobs: 50, 
        price: 299,
        paymentStatus: isEditMode ? formData.paymentStatus : "trial"
      },
      enterprise: { 
        features: ["basic-matching", "ai-matching", "video-interviews", "advanced-analytics", "custom-integrations", "white-label", "sso", "bulk-import"], 
        maxUsers: 500, 
        maxJobs: 200, 
        price: 999,
        paymentStatus: isEditMode ? formData.paymentStatus : "trial"
      },
    }

    const config = planConfigs[formData.plan as keyof typeof planConfigs]
    if (config) {
      setFormData(prev => ({
        ...prev,
        featuresEnabled: config.features,
        maxUsers: config.maxUsers,
        maxJobs: config.maxJobs,
        monthlyPrice: config.price,
        paymentStatus: config.paymentStatus,
        subscriptionStatus: formData.plan === "free" ? "active" : (isEditMode ? prev.subscriptionStatus : "trial")
      }))
    }
  }, [formData.plan, isEditMode])

  const fetchTenantData = async (id: string) => {
    setFetchingData(true)
    try {
      const response = await fetch(`/api/super-admin/tenants/${id}/edit`)
      if (response.ok) {
        const tenant = await response.json()
        console.log("Received tenant data:", tenant)
        
        // Map the tenant data to form structure
        setFormData({
          companyName: tenant.companyName || "",
          adminName: tenant.adminName || "",
          adminEmail: tenant.adminEmail || "",
          plan: tenant.plan || "free",
          industry: tenant.industry || "",
          location: tenant.location || "",
          website: tenant.website || "",
          description: tenant.description || "",
          customBranding: tenant.customBranding || false,
          recruiters: tenant.recruiters || [],
          candidates: tenant.candidates || [],
          featuresEnabled: tenant.settings?.featuresEnabled || ["basic-matching"],
          maxUsers: tenant.settings?.maxUsers || 10,
          maxJobs: tenant.settings?.maxJobs || 5,
          subscriptionStatus: tenant.subscriptionStatus || "active",
          paymentStatus: tenant.billing?.paymentStatus || "free",
          monthlyPrice: tenant.billing?.monthlyPrice || 0,
          nextBillingDate: tenant.billing?.nextBillingDate || "",
          trialEndsAt: tenant.billing?.trialEndsAt || "",
        })

        // Set usage data (read-only)
        setUsageData({
          activeUsers: tenant.usage?.activeUsers || 0,
          jobsPosted: tenant.usage?.jobsPosted || 0,
          testsAssigned: tenant.usage?.testsAssigned || 0,
          storageUsed: tenant.usage?.storageUsed || "0MB"
        })
        
        console.log("Form data set successfully")
      } else {
        const errorData = await response.json()
        console.error("API Error:", errorData)
        toast.error("Failed to fetch tenant data")
        router.push("/super-admin/tenants")
      }
    } catch (error) {
      console.error("Failed to fetch tenant data:", error)
      toast.error("Failed to fetch tenant data")
      router.push("/super-admin/tenants")
    } finally {
      setFetchingData(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const url = isEditMode 
        ? `/api/super-admin/tenants/edit/${tenantId}`
        : "/api/super-admin/tenants"
      
      const method = isEditMode ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        toast.success(isEditMode ? "Tenant updated successfully" : "Tenant created successfully")
        router.push("/super-admin/tenants")
      } else {
        const error = await response.json()
        toast.error(error.message || `Failed to ${isEditMode ? "update" : "create"} tenant`)
      }
    } catch (error) {
      console.error(`Failed to ${isEditMode ? "update" : "create"} tenant:`, error)
      toast.error(`Failed to ${isEditMode ? "update" : "create"} tenant`)
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (field: string, value: string | boolean | number | string[]) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const addRecruiter = () => {
    if (newRecruiter.trim() && !formData.recruiters.includes(newRecruiter.trim())) {
      handleInputChange("recruiters", [...formData.recruiters, newRecruiter.trim()])
      setNewRecruiter("")
    }
  }

  const removeRecruiter = (recruiter: string) => {
    handleInputChange("recruiters", formData.recruiters.filter(r => r !== recruiter))
  }

  const addCandidate = () => {
    if (newCandidate.trim() && !formData.candidates.includes(newCandidate.trim())) {
      handleInputChange("candidates", [...formData.candidates, newCandidate.trim()])
      setNewCandidate("")
    }
  }

  const removeCandidate = (candidate: string) => {
    handleInputChange("candidates", formData.candidates.filter(c => c !== candidate))
  }

  const toggleFeature = (featureId: string) => {
    const currentFeatures = formData.featuresEnabled
    if (currentFeatures.includes(featureId)) {
      handleInputChange("featuresEnabled", currentFeatures.filter(f => f !== featureId))
    } else {
      handleInputChange("featuresEnabled", [...currentFeatures, featureId])
    }
  }

  // Show loading spinner while fetching data in edit mode
  if (isEditMode && fetchingData) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex items-center space-x-4">
        <Button variant="outline" size="sm" asChild>
          <Link href="/super-admin/tenants">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Tenants
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {isEditMode ? "Edit Tenant" : "Create New Tenant"}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {isEditMode ? "Update company information and settings" : "Add a new company to the platform"}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Tabs defaultValue="company" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="company" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Company
            </TabsTrigger>
            <TabsTrigger value="users" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Users
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Settings
            </TabsTrigger>
            <TabsTrigger value="billing" className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              Billing
            </TabsTrigger>
            <TabsTrigger value="usage" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Usage
            </TabsTrigger>
          </TabsList>

          {/* Company Information Tab */}
          <TabsContent value="company">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Basic Information</CardTitle>
                  <CardDescription>Core company details and contact information</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="companyName">Company Name *</Label>
                    <Input
                      id="companyName"
                      value={formData.companyName}
                      onChange={(e) => handleInputChange("companyName", e.target.value)}
                      placeholder="Enter company name"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="industry">Industry</Label>
                    <Select 
                      key={`industry-${formData.industry}`} 
                      value={formData.industry} 
                      onValueChange={(value) => handleInputChange("industry", value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select industry" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="technology">Technology</SelectItem>
                        <SelectItem value="healthcare">Healthcare</SelectItem>
                        <SelectItem value="finance">Finance</SelectItem>
                        <SelectItem value="education">Education</SelectItem>
                        <SelectItem value="retail">Retail</SelectItem>
                        <SelectItem value="manufacturing">Manufacturing</SelectItem>
                        <SelectItem value="consulting">Consulting</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      value={formData.location}
                      onChange={(e) => handleInputChange("location", e.target.value)}
                      placeholder="e.g., San Francisco, CA"
                    />
                  </div>

                  <div>
                    <Label htmlFor="website">Website</Label>
                    <Input
                      id="website"
                      type="url"
                      value={formData.website}
                      onChange={(e) => handleInputChange("website", e.target.value)}
                      placeholder="https://company.com"
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Admin User</CardTitle>
                  <CardDescription>Primary administrator for this tenant</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="adminName">Admin Name *</Label>
                    <Input
                      id="adminName"
                      value={formData.adminName}
                      onChange={(e) => handleInputChange("adminName", e.target.value)}
                      placeholder="Enter admin full name"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="adminEmail">Admin Email *</Label>
                    <Input
                      id="adminEmail"
                      type="email"
                      value={formData.adminEmail}
                      onChange={(e) => handleInputChange("adminEmail", e.target.value)}
                      placeholder="admin@company.com"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="description">Company Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => handleInputChange("description", e.target.value)}
                      placeholder="Brief description of the company"
                      rows={4}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Recruiters</CardTitle>
                  <CardDescription>Manage recruiter users for this tenant</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex space-x-2">
                    <Input
                      value={newRecruiter}
                      onChange={(e) => setNewRecruiter(e.target.value)}
                      placeholder="Enter recruiter ID or email"
                      onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addRecruiter())}
                    />
                    <Button type="button" onClick={addRecruiter} size="sm">
                      <UserPlus className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {formData.recruiters.map((recruiter, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                        <span className="text-sm">{recruiter}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeRecruiter(recruiter)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    {formData.recruiters.length === 0 && (
                      <p className="text-sm text-gray-500">No recruiters added yet</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Candidates</CardTitle>
                  <CardDescription>Manage candidate users for this tenant</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex space-x-2">
                    <Input
                      value={newCandidate}
                      onChange={(e) => setNewCandidate(e.target.value)}
                      placeholder="Enter candidate ID or email"
                      onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addCandidate())}
                    />
                    <Button type="button" onClick={addCandidate} size="sm">
                      <UserPlus className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {formData.candidates.map((candidate, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                        <span className="text-sm">{candidate}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeCandidate(candidate)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    {formData.candidates.length === 0 && (
                      <p className="text-sm text-gray-500">No candidates added yet</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Plan & Features</CardTitle>
                  <CardDescription>Subscription plan and enabled features</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="plan">Subscription Plan *</Label>
                    <Select 
                      key={`plan-${formData.plan}`} 
                      value={formData.plan} 
                      onValueChange={(value) => handleInputChange("plan", value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="free">
                          <div>
                            <div className="font-medium">Free Plan</div>
                            <div className="text-sm text-gray-500">$0/month • 10 users • 5 jobs</div>
                          </div>
                        </SelectItem>
                        <SelectItem value="pro">
                          <div>
                            <div className="font-medium">Pro Plan</div>
                            <div className="text-sm text-gray-500">$299/month • 100 users • 50 jobs</div>
                          </div>
                        </SelectItem>
                        <SelectItem value="enterprise">
                          <div>
                            <div className="font-medium">Enterprise Plan</div>
                            <div className="text-sm text-gray-500">$999/month • 500 users • 200 jobs</div>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="maxUsers">Max Users</Label>
                      <Input
                        id="maxUsers"
                        type="number"
                        value={formData.maxUsers}
                        onChange={(e) => handleInputChange("maxUsers", parseInt(e.target.value) || 0)}
                        min="1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="maxJobs">Max Jobs</Label>
                      <Input
                        id="maxJobs"
                        type="number"
                        value={formData.maxJobs}
                        onChange={(e) => handleInputChange("maxJobs", parseInt(e.target.value) || 0)}
                        min="1"
                      />
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Switch
                      id="customBranding"
                      key={`custom-branding-${formData.customBranding}`}
                      checked={formData.customBranding}
                      onCheckedChange={(checked) => handleInputChange("customBranding", checked)}
                    />
                    <Label htmlFor="customBranding">Enable Custom Branding</Label>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5" />
                    Features Enabled
                  </CardTitle>
                  <CardDescription>Select which features are available for this tenant</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    {availableFeatures.map((feature) => (
                      <div key={feature.id} className="flex items-start space-x-3">
                        <Checkbox
                          id={feature.id}
                          checked={formData.featuresEnabled.includes(feature.id)}
                          onCheckedChange={() => toggleFeature(feature.id)}
                        />
                        <div className="space-y-1">
                          <Label htmlFor={feature.id} className="text-sm font-medium cursor-pointer">
                            {feature.label}
                          </Label>
                          <p className="text-xs text-gray-500">{feature.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Billing Tab */}
          <TabsContent value="billing">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Subscription Status</CardTitle>
                  <CardDescription>Current subscription and payment information</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="subscriptionStatus">Subscription Status</Label>
                    <Select 
                      value={formData.subscriptionStatus} 
                      onValueChange={(value) => handleInputChange("subscriptionStatus", value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="trial">Trial</SelectItem>
                        <SelectItem value="suspended">Suspended</SelectItem>
                        <SelectItem value="expired">Expired</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="paymentStatus">Payment Status</Label>
                    <Select 
                      value={formData.paymentStatus} 
                      onValueChange={(value) => handleInputChange("paymentStatus", value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="free">Free</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                        <SelectItem value="trial">Trial</SelectItem>
                        <SelectItem value="overdue">Overdue</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="monthlyPrice">Monthly Price ($)</Label>
                    <Input
                      id="monthlyPrice"
                      type="number"
                      value={formData.monthlyPrice}
                      onChange={(e) => handleInputChange("monthlyPrice", parseFloat(e.target.value) || 0)}
                      min="0"
                      step="0.01"
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Billing Dates</CardTitle>
                  <CardDescription>Important billing and trial dates</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="nextBillingDate">Next Billing Date</Label>
                    <Input
                      id="nextBillingDate"
                      type="datetime-local"
                      value={formData.nextBillingDate ? new Date(formData.nextBillingDate).toISOString().slice(0, 16) : ""}
                      onChange={(e) => handleInputChange("nextBillingDate", e.target.value ? new Date(e.target.value).toISOString() : "")}
                    />
                  </div>

                  {formData.trialEndsAt && (
                    <div>
                      <Label htmlFor="trialEndsAt">Trial Ends At</Label>
                      <Input
                        id="trialEndsAt"
                        type="datetime-local"
                        value={new Date(formData.trialEndsAt).toISOString().slice(0, 16)}
                        onChange={(e) => handleInputChange("trialEndsAt", e.target.value ? new Date(e.target.value).toISOString() : "")}
                      />
                    </div>
                  )}

                  <div className="p-4 bg-blue-50 rounded-lg">
                    <h4 className="font-medium text-blue-900 mb-2">Billing Summary</h4>
                    <div className="space-y-1 text-sm text-blue-800">
                      <div>Plan: <Badge variant="outline">{formData.plan.toUpperCase()}</Badge></div>
                      <div>Monthly Price: ${formData.monthlyPrice}</div>
                      <div>Status: <Badge variant={formData.paymentStatus === 'paid' ? 'default' : 'secondary'}>{formData.paymentStatus}</Badge></div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Usage Tab */}
          <TabsContent value="usage">
            <Card>
              <CardHeader>
                <CardTitle>Usage Statistics</CardTitle>
                <CardDescription>Current usage metrics for this tenant (read-only)</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-blue-600">{usageData.activeUsers}</div>
                    <div className="text-sm text-gray-600">Active Users</div>
                    <div className="text-xs text-gray-500">of {formData.maxUsers} allowed</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-green-600">{usageData.jobsPosted}</div>
                    <div className="text-sm text-gray-600">Jobs Posted</div>
                    <div className="text-xs text-gray-500">of {formData.maxJobs} allowed</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-purple-600">{usageData.testsAssigned}</div>
                    <div className="text-sm text-gray-600">Tests Assigned</div>
                    <div className="text-xs text-gray-500">total assessments</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-orange-600">{usageData.storageUsed}</div>
                    <div className="text-sm text-gray-600">Storage Used</div>
                    <div className="text-xs text-gray-500">files and data</div>
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">User Capacity</span>
                    <span className="text-sm font-medium">{usageData.activeUsers}/{formData.maxUsers}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full" 
                      style={{ width: `${Math.min((usageData.activeUsers / formData.maxUsers) * 100, 100)}%` }}
                    ></div>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Job Capacity</span>
                    <span className="text-sm font-medium">{usageData.jobsPosted}/{formData.maxJobs}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-green-600 h-2 rounded-full" 
                      style={{ width: `${Math.min((usageData.jobsPosted / formData.maxJobs) * 100, 100)}%` }}
                    ></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end space-x-4">
          <Button type="button" variant="outline" asChild>
            <Link href="/super-admin/tenants">Cancel</Link>
          </Button>
          <Button type="submit" disabled={loading}>
            {loading ? (isEditMode ? "Updating..." : "Creating...") : (isEditMode ? "Update Tenant" : "Create Tenant")}
          </Button>
        </div>
      </form>
    </div>
  )
}
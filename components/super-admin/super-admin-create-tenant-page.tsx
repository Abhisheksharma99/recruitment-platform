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
import { Building2, ArrowLeft, Users, UserPlus, X, Settings, CreditCard, BarChart3, Zap, ChevronRight, ChevronLeft } from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"
import { UserModal } from "./modals/AddUserModal"
import { FEATURES, getAllCategories, getFeaturesByCategory, TIER_FEATURES } from "@/lib/features"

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

// Get all available features organized by category
const getAvailableFeatures = () => {
  const categories = getAllCategories()
  return categories.map(category => ({
    category,
    features: getFeaturesByCategory(category)
  }))
}

const tabs = [
  { id: "company", label: "Company", icon: Building2 },
  { id: "users", label: "Users", icon: Users },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "usage", label: "Usage", icon: BarChart3 }, // Only visible in edit mode
]

export function SuperAdminCreateTenantPage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(false)
  const [fetchingData, setFetchingData] = useState(false)
  const [currentTab, setCurrentTab] = useState("company")
  const [showUserModal, setShowUserModal] = useState(false)
  const [currentlyCreatedTenantId, setCurrentlyCreatedTenantId] = useState<string | null>(null)
  const [currentlyCreatedCompanyId, setCurrentlyCreatedCompanyId] = useState<string | null>(null)
  const [createdUsers, setCreatedUsers] = useState<any[]>([]) // Track users created during tenant creation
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
    featuresEnabled: TIER_FEATURES.free,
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

  // Get available tabs based on mode
  const availableTabs = isEditMode ? tabs : tabs.filter(tab => tab.id !== "usage")
  const currentTabIndex = availableTabs.findIndex(tab => tab.id === currentTab)
  const isLastTab = currentTabIndex === availableTabs.length - 1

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
        features: TIER_FEATURES.free, 
        maxUsers: 10, 
        maxJobs: 5, 
        price: 0,
        paymentStatus: "free"
      },
      pro: { 
        features: TIER_FEATURES.pro, 
        maxUsers: 100, 
        maxJobs: 50, 
        price: 299,
        paymentStatus: isEditMode ? formData.paymentStatus : "trial"
      },
      enterprise: { 
        features: TIER_FEATURES.enterprise, 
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
      const response = await fetch(`/api/super-admin/tenants/${id}/edit`, {
        credentials: 'include'
      })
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
          customBranding: tenant.settings?.customBranding || false,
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

  // Validation functions for each tab
const validateCompanyTab = () => {
  if (!formData.companyName.trim()) {
    toast.error("Company name is required")
    setCurrentTab("company")
    return false
  }
  if (!formData.adminName.trim()) {
    toast.error("Admin name is required")
    setCurrentTab("company")
    return false
  }
  if (!formData.adminEmail.trim()) {
    toast.error("Admin email is required")
    setCurrentTab("company")
    return false
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(formData.adminEmail.trim())) {
    toast.error("Please enter a valid admin email address")
    setCurrentTab("company")
    return false
  }
  
  // Check for valid website URL if provided
  if (formData.website && formData.website.trim()) {
    try {
      new URL(formData.website.trim())
    } catch {
      toast.error("Please enter a valid website URL (include https://)")
      setCurrentTab("company")
      return false
    }
  }
  
  return true
}

  const validateUsersTab = () => {
    // At least admin is required (which we already validated in company tab)
    // Recruiters are not strictly required, but at least one user should exist
    const totalUsers = 1 + formData.recruiters.length // 1 for admin + recruiters
    if (totalUsers < 1) {
      toast.error("At least one user (admin) is required")
      return false
    }
    return true
  }

  const validateSettingsTab = () => {
    if (formData.maxUsers < 1) {
      toast.error("Max users must be at least 1")
      return false
    }
    if (formData.maxJobs < 1) {
      toast.error("Max jobs must be at least 1")
      return false
    }
    if (formData.featuresEnabled.length === 0) {
      toast.error("At least one feature must be enabled")
      return false
    }
    return true
  }

  const validateBillingTab = () => {
    if (formData.monthlyPrice < 0) {
      toast.error("Monthly price cannot be negative")
      return false
    }
    return true
  }

  const validateCurrentTab = () => {
    switch (currentTab) {
      case "company":
        return validateCompanyTab()
      case "users":
        return validateUsersTab()
      case "settings":
        return validateSettingsTab()
      case "billing":
        return validateBillingTab()
      default:
        return true
    }
  }

  const handleNext = () => {
    if (validateCurrentTab()) {
      const nextTabIndex = currentTabIndex + 1
      if (nextTabIndex < availableTabs.length) {
        setCurrentTab(availableTabs[nextTabIndex].id)
      }
    }
  }

  const handlePrevious = () => {
    const prevTabIndex = currentTabIndex - 1
    if (prevTabIndex >= 0) {
      setCurrentTab(availableTabs[prevTabIndex].id)
    }
  }
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault()
  
  // Validate all tabs before submission
  if (!validateCompanyTab() || !validateUsersTab() || !validateSettingsTab() || !validateBillingTab()) {
    return
  }

  setLoading(true)

  try {
    const url = isEditMode 
      ? `/api/super-admin/tenants/${tenantId}/edit`
      : "/api/super-admin/tenants"
    
    const method = isEditMode ? "PUT" : "POST"

    // Format the payload to exactly match what the API expects
    const payload = {
      // Basic company information
      companyName: formData.companyName.trim(),
      adminName: formData.adminName.trim(),
      adminEmail: formData.adminEmail.trim().toLowerCase(),
      
      // Company details
      industry: formData.industry || null,
      location: formData.location || null,
      website: formData.website || null,
      description: formData.description || null,
      
      // Plan and subscription settings
      plan: formData.plan,
      subscriptionStatus: formData.subscriptionStatus,
      paymentStatus: formData.paymentStatus,
      monthlyPrice: formData.monthlyPrice,
      nextBillingDate: formData.nextBillingDate,
      trialEndsAt: formData.trialEndsAt,
      
      // Feature and limit settings
      featuresEnabled: formData.featuresEnabled,
      maxUsers: formData.maxUsers,
      maxJobs: formData.maxJobs,
      customBranding: formData.customBranding,
      
      // Users (for edit mode or if any were added during creation)
      recruiters: formData.recruiters || [],
      candidates: formData.candidates || [],
      
      // Additional admin details to ensure proper user creation
      adminDetails: {
        name: formData.adminName.trim(),
        email: formData.adminEmail.trim().toLowerCase(),
        role: 'admin',
        location: formData.location || null,
        department: 'Administration',
        title: 'Administrator',
        phone: null // Can be added later via user management
      }
    }

    // Debug logging
    console.log('📋 Submitting tenant payload:', JSON.stringify(payload, null, 2))

    const response = await fetch(url, {
      method,
      headers: { 
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      credentials: 'include', // Ensure authentication cookies are sent
      body: JSON.stringify(payload),
    })

    const responseData = await response.json()
    console.log('📋 API Response:', responseData)

    if (response.ok) {
      if (!isEditMode) {
        // Store the created tenant and company IDs for potential user creation
        setCurrentlyCreatedTenantId(responseData.tenant?.id)
        setCurrentlyCreatedCompanyId(responseData.tenant?.companyId)
        
        // Show admin user details if available
        if (responseData.adminUser) {
          console.log('📋 Admin user created:', responseData.adminUser)
          toast.success(`Tenant created! Admin password: ${responseData.adminUser.defaultPassword}`)
        } else {
          toast.success("Tenant created successfully")
        }
      } else {
        toast.success("Tenant updated successfully")
      }
      
      // Small delay to ensure user sees the success message
      setTimeout(() => {
        router.push("/super-admin/tenants")
      }, 1500)
    } else {
      console.error('❌ API Error:', responseData)
      toast.error(responseData.error || `Failed to ${isEditMode ? "update" : "create"} tenant`)
    }
  } catch (error) {
    console.error(`❌ Failed to ${isEditMode ? "update" : "create"} tenant:`, error)
    toast.error(`Network error: Failed to ${isEditMode ? "update" : "create"} tenant`)
  } finally {
    setLoading(false)
  }
}

  const handleInputChange = (field: string, value: string | boolean | number | string[]) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleUserCreated = (user: any) => {
    setCreatedUsers(prev => [...prev, user])
    setShowUserModal(false)
    toast.success(`User ${user.name} added successfully!`)
  }

  const toggleFeature = (featureId: string) => {
    const currentFeatures = formData.featuresEnabled
    if (currentFeatures.includes(featureId)) {
      handleInputChange("featuresEnabled", currentFeatures.filter(f => f !== featureId))
    } else {
      handleInputChange("featuresEnabled", [...currentFeatures, featureId])
    }
  }

  const handleSelectAllCategory = (category: string) => {
    const categoryFeatures = getFeaturesByCategory(category).map(f => f.id)
    const allCategorySelected = categoryFeatures.every(featureId => formData.featuresEnabled.includes(featureId))
    
    if (allCategorySelected) {
      // Deselect all features in this category
      handleInputChange("featuresEnabled", formData.featuresEnabled.filter(featureId => !categoryFeatures.includes(featureId)))
    } else {
      // Select all features in this category
      const newFeatures = [
        ...formData.featuresEnabled,
        ...categoryFeatures.filter(featureId => !formData.featuresEnabled.includes(featureId))
      ]
      handleInputChange("featuresEnabled", newFeatures)
    }
  }

  const isCategoryAllSelected = (category: string) => {
    const categoryFeatures = getFeaturesByCategory(category).map(f => f.id)
    return categoryFeatures.length > 0 && categoryFeatures.every(featureId => formData.featuresEnabled.includes(featureId))
  }

  const isCategoryPartiallySelected = (category: string) => {
    const categoryFeatures = getFeaturesByCategory(category).map(f => f.id)
    const selectedCount = categoryFeatures.filter(featureId => formData.featuresEnabled.includes(featureId)).length
    return selectedCount > 0 && selectedCount < categoryFeatures.length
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
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
            {isEditMode ? "Edit Tenant" : "Create New Tenant"}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {isEditMode ? "Update company information and settings" : "Add a new company to the platform"}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Tabs value={currentTab} onValueChange={setCurrentTab} className="space-y-6">
          <TabsList className="grid w-full" style={{ gridTemplateColumns: `repeat(${availableTabs.length}, minmax(0, 1fr))` }}>
            {availableTabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} className="flex items-center gap-2">
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </TabsTrigger>
            ))}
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
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>User Management</CardTitle>
                  <CardDescription>
                    {isEditMode 
                      ? "Manage users for this tenant" 
                      : "Add users to this tenant (optional - can be done after tenant creation)"
                    }
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Add User Button */}
                  <div className="flex items-center justify-between p-4 border rounded-lg bg-gray-50 dark:bg-gray-800">
                    <div>
                      <h3 className="font-medium">Add Team Members</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Create user accounts for this tenant with proper permissions
                      </p>
                    </div>
                    <Button 
                      type="button" 
                      onClick={() => setShowUserModal(true)}
                      disabled={!isEditMode && !currentlyCreatedTenantId}
                    >
                      <UserPlus className="h-4 w-4 mr-2" />
                      Add User
                    </Button>
                  </div>

                  {/* Display created users during tenant creation */}
                  {!isEditMode && createdUsers.length > 0 && (
                    <div className="space-y-4">
                      <h3 className="font-medium">Users Added to This Tenant</h3>
                      <div className="space-y-2">
                        {createdUsers.map((user, index) => (
                          <div key={index} className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                            <div>
                              <p className="font-medium text-green-800 dark:text-green-200">{user.name}</p>
                              <p className="text-sm text-green-600 dark:text-green-400">{user.email} • {user.role}</p>
                            </div>
                            <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                              Added
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Display existing users in edit mode */}
                  {isEditMode && (
                    <div className="space-y-4">
                      <h3 className="font-medium">Current Users</h3>
                      
                      {/* Admin */}
                      <div className="p-4 border rounded-lg">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">{formData.adminName}</p>
                            <p className="text-sm text-gray-600 dark:text-gray-400">{formData.adminEmail} • Admin</p>
                          </div>
                          <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                            Admin
                          </Badge>
                        </div>
                      </div>

                      {/* Recruiters */}
                      {formData.recruiters.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Recruiters</h4>
                          {formData.recruiters.map((recruiter, index) => (
                            <div key={index} className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                              <div>
                                <p className="font-medium">{recruiter}</p>
                                <p className="text-sm text-blue-600 dark:text-blue-400">Recruiter</p>
                              </div>
                              <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                                Recruiter
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Candidates */}
                      {formData.candidates.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Candidates</h4>
                          {formData.candidates.map((candidate, index) => (
                            <div key={index} className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                              <div>
                                <p className="font-medium">{candidate}</p>
                                <p className="text-sm text-green-600 dark:text-green-400">Candidate</p>
                              </div>
                              <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                                Candidate
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}

                      {formData.recruiters.length === 0 && formData.candidates.length === 0 && (
                        <p className="text-sm text-gray-500 text-center py-4">
                          Only admin user currently exists. Add more team members using the button above.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Info for create mode */}
                  {!isEditMode && (
                    <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                      <h3 className="font-medium text-blue-800 dark:text-blue-200 mb-2">
                        User Management Info
                      </h3>
                      <p className="text-sm text-blue-700 dark:text-blue-300">
                        You can add users during tenant creation or later from the tenant management page. 
                        An admin user will be automatically created with the details from the Company tab.
                      </p>
                    </div>
                  )}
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

              <Card className="flex flex-col h-[calc(100vh-200px)]">
                <CardHeader className="flex-shrink-0">
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5" />
                    Features Enabled
                  </CardTitle>
                  <CardDescription>Select which features are available for this tenant</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto">
                  <div className="space-y-6 pr-2">
                    {getAvailableFeatures().map((categoryGroup) => (
                      <div key={categoryGroup.category} className="space-y-3">
                        <div className="flex items-center justify-between border-b pb-1 sticky top-0 bg-white dark:bg-gray-900 z-10">
                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`category-${categoryGroup.category}`}
                              checked={isCategoryAllSelected(categoryGroup.category)}
                              onCheckedChange={() => handleSelectAllCategory(categoryGroup.category)}
                              className={isCategoryPartiallySelected(categoryGroup.category) ? "data-[state=checked]:bg-blue-500" : ""}
                            />
                            <Label 
                              htmlFor={`category-${categoryGroup.category}`} 
                              className="text-sm font-semibold text-gray-900 dark:text-white cursor-pointer"
                            >
                              {categoryGroup.category}
                            </Label>
                          </div>
                          <Badge variant="outline" className="text-xs">
                            {categoryGroup.features.length} features
                          </Badge>
                        </div>
                        <div className="space-y-3 pl-2">
                          {categoryGroup.features.map((feature) => (
                            <div key={feature.id} className="flex items-start space-x-3">
                              <Checkbox
                                id={feature.id}
                                checked={formData.featuresEnabled.includes(feature.id)}
                                onCheckedChange={() => toggleFeature(feature.id)}
                              />
                              <div className="space-y-1 flex-1">
                                <div className="flex items-center gap-2">
                                  <Label htmlFor={feature.id} className="text-sm font-medium cursor-pointer">
                                    {feature.name}
                                  </Label>
                                  <Badge 
                                    variant="outline" 
                                    className={`text-xs ${
                                      feature.requiredTier === 'free' ? 'bg-green-50 text-green-700' :
                                      feature.requiredTier === 'pro' ? 'bg-blue-50 text-blue-700' :
                                      'bg-purple-50 text-purple-700'
                                    }`}
                                  >
                                    {feature.requiredTier}
                                  </Badge>
                                </div>
                                <p className="text-xs text-gray-500">{feature.description}</p>
                                {feature.routePath && (
                                  <p className="text-xs text-blue-600 dark:text-blue-400">
                                    Route: {feature.routePath}
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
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

          {/* Usage Tab - Only visible in edit mode */}
          {isEditMode && (
            <TabsContent value="usage">
              <Card>
                <CardHeader>
                  <CardTitle>Usage Statistics</CardTitle>
                  <CardDescription>Current usage metrics for this tenant (read-only)</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                    <div className="text-center">
                      <div className="text-2xl sm:text-3xl font-bold text-blue-600">{usageData.activeUsers}</div>
                      <div className="text-sm text-gray-600">Active Users</div>
                      <div className="text-xs text-gray-500">of {formData.maxUsers} allowed</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl sm:text-3xl font-bold text-green-600">{usageData.jobsPosted}</div>
                      <div className="text-sm text-gray-600">Jobs Posted</div>
                      <div className="text-xs text-gray-500">of {formData.maxJobs} allowed</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl sm:text-3xl font-bold text-purple-600">{usageData.testsAssigned}</div>
                      <div className="text-sm text-gray-600">Tests Assigned</div>
                      <div className="text-xs text-gray-500">total assessments</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl sm:text-3xl font-bold text-orange-600">{usageData.storageUsed}</div>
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
          )}
        </Tabs>

        {/* Navigation Buttons */}
        <div className="flex justify-between">
          <Button 
            type="button" 
            variant="outline" 
            onClick={handlePrevious}
            disabled={currentTabIndex === 0}
          >
            <ChevronLeft className="h-4 w-4 mr-2" />
            Previous
          </Button>

          <div className="flex space-x-4">
            <Button type="button" variant="outline" asChild>
              <Link href="/super-admin/tenants">Cancel</Link>
            </Button>
            
            {isLastTab ? (
              <Button type="submit" disabled={loading}>
                {loading ? (isEditMode ? "Updating..." : "Creating...") : (isEditMode ? "Update Tenant" : "Create Tenant")}
              </Button>
            ) : (
              <Button type="button" onClick={handleNext}>
                Next
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </form>

      {/* User Creation Modal */}
      <UserModal
        isOpen={showUserModal}
        onClose={() => setShowUserModal(false)}
        onSuccess={handleUserCreated}
        tenantId={currentlyCreatedTenantId || (isEditMode ? tenantId : undefined)}
        companyId={currentlyCreatedCompanyId || formData.companyId}
        mode={isEditMode ? 'standalone' : 'tenant-creation'}
      />
    </div>
  )
}
"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { 
  Loader2, 
  UserPlus, 
  Shield, 
  Building, 
  User,
  Mail,
  Briefcase,
  MapPin,
  Phone,
  AlertCircle,
  CheckCircle,
  ArrowLeft
} from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import Link from "next/link"

interface CreateUserData {
  email: string
  name: string
  role: 'admin' | 'recruiter' | 'candidate'
  tenantId?: string
  companyId?: string
  phone?: string
  location?: string
  department?: string
  title?: string
}

export function SuperAdminAddUser() {
  const [formData, setFormData] = useState<CreateUserData>({
    email: "",
    name: "",
    role: "candidate",
    tenantId: "",
    companyId: "",
    phone: "",
    location: "",
    department: "",
    title: ""
  })
  
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)
  const [createdUser, setCreatedUser] = useState<any>(null)

  const handleInputChange = (field: keyof CreateUserData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
    setError("")
  }

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    // Validation
    if (!formData.email || !formData.name || !formData.role) {
      setError("Email, name, and role are required")
      setLoading(false)
      return
    }

    if (!validateEmail(formData.email)) {
      setError("Please enter a valid email address")
      setLoading(false)
      return
    }

    try {
      const response = await fetch('/api/super-admin/create-user', {
        credentials: 'include',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(formData)
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess(true)
        setCreatedUser(data.user)
        toast.success(`User created successfully: ${formData.email}`)
        
        // Reset form
        setFormData({
          email: "",
          name: "",
          role: "candidate",
          tenantId: "",
          companyId: "",
          phone: "",
          location: "",
          department: "",
          title: ""
        })
      } else {
        setError(data.error || "Failed to create user")
      }
    } catch (error) {
      console.error('Create user error:', error)
      setError("Failed to create user. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleCreateAnother = () => {
    setSuccess(false)
    setCreatedUser(null)
  }

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin':
        return <Shield className="h-4 w-4 text-red-600" />
      case 'recruiter':
        return <Building className="h-4 w-4 text-blue-600" />
      case 'candidate':
        return <User className="h-4 w-4 text-green-600" />
      default:
        return <User className="h-4 w-4" />
    }
  }

  const getRoleBadge = (role: string) => {
    const colors = {
      admin: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
      recruiter: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
      candidate: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
    }
    return (
      <Badge className={colors[role as keyof typeof colors]}>
        {role.charAt(0).toUpperCase() + role.slice(1)}
      </Badge>
    )
  }

  if (success && createdUser) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-2xl mx-auto">
          {/* Back Button */}
          <div className="mb-6">
            <Button variant="outline" asChild>
              <Link href="/super-admin" className="flex items-center space-x-2">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Dashboard</span>
              </Link>
            </Button>
          </div>

          {/* Success Card */}
          <Card className="border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mb-4">
                <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-400" />
              </div>
              <CardTitle className="text-green-800 dark:text-green-200">User Created Successfully!</CardTitle>
              <CardDescription className="text-green-700 dark:text-green-300">
                The new user account has been created and is ready to use
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* User Details */}
              <div className="bg-white dark:bg-gray-900 rounded-lg p-4 border">
                <h3 className="font-medium text-foreground mb-4 flex items-center space-x-2">
                  <User className="h-5 w-5" />
                  <span>User Account Details</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm text-muted-foreground">Name</Label>
                    <p className="font-medium">{createdUser.name}</p>
                  </div>
                  <div>
                    <Label className="text-sm text-muted-foreground">Email</Label>
                    <p className="font-medium">{createdUser.email}</p>
                  </div>
                  <div>
                    <Label className="text-sm text-muted-foreground">Role</Label>
                    <div className="mt-1">
                      {getRoleBadge(createdUser.role)}
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm text-muted-foreground">User ID</Label>
                    <p className="font-mono text-sm">{createdUser.id}</p>
                  </div>
                </div>
              </div>

              {/* Login Credentials */}
              <div className="bg-blue-50 dark:bg-blue-950 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                <h3 className="font-medium text-blue-800 dark:text-blue-200 mb-4 flex items-center space-x-2">
                  <Shield className="h-5 w-5" />
                  <span>Login Credentials</span>
                </h3>
                <div className="space-y-3">
                  <div>
                    <Label className="text-sm text-blue-700 dark:text-blue-300">Email</Label>
                    <p className="font-mono bg-white dark:bg-gray-900 p-2 rounded border">
                      {createdUser.email}
                    </p>
                  </div>
                  <div>
                    <Label className="text-sm text-blue-700 dark:text-blue-300">Default Password</Label>
                    <p className="font-mono bg-white dark:bg-gray-900 p-2 rounded border">
                      Welcome2025!
                    </p>
                  </div>
                </div>
              </div>

              {/* Instructions */}
              <div className="bg-yellow-50 dark:bg-yellow-950 rounded-lg p-4 border border-yellow-200 dark:border-yellow-800">
                <h3 className="font-medium text-yellow-800 dark:text-yellow-200 mb-2">
                  Next Steps
                </h3>
                <ul className="text-sm text-yellow-700 dark:text-yellow-300 space-y-1">
                  <li>• Send the login credentials to the user via secure channel</li>
                  <li>• User will be prompted to change password on first login</li>
                  <li>• User must set a new password meeting security requirements</li>
                  <li>• Account is immediately active and ready to use</li>
                </ul>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3">
                <Button onClick={handleCreateAnother} className="flex-1">
                  <UserPlus className="h-4 w-4 mr-2" />
                  Create Another User
                </Button>
                <Button variant="outline" asChild className="flex-1">
                  <Link href="/super-admin/users">
                    View All Users
                  </Link>
                </Button>
                <Button variant="outline" asChild className="flex-1">
                  <Link href="/super-admin">
                    Back to Dashboard
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-4 mb-6">
            <Button variant="outline" asChild>
              <Link href="/super-admin" className="flex items-center space-x-2">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Dashboard</span>
              </Link>
            </Button>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
              <UserPlus className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Add New User</h1>
              <p className="text-muted-foreground">Create a new user account with default password</p>
            </div>
          </div>
        </div>

        {/* Form */}
        <Card>
          <CardHeader>
            <CardTitle>User Information</CardTitle>
            <CardDescription>
              Fill in the details for the new user. They will receive a default password that must be changed on first login.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-6">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Basic Information</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="flex items-center space-x-2">
                      <User className="h-4 w-4" />
                      <span>Full Name *</span>
                    </Label>
                    <Input
                      id="name"
                      type="text"
                      value={formData.name}
                      onChange={(e) => handleInputChange('name', e.target.value)}
                      placeholder="John Doe"
                      disabled={loading}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email" className="flex items-center space-x-2">
                      <Mail className="h-4 w-4" />
                      <span>Email Address *</span>
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => handleInputChange('email', e.target.value)}
                      placeholder="john.doe@company.com"
                      disabled={loading}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="role" className="flex items-center space-x-2">
                    <Shield className="h-4 w-4" />
                    <span>Role *</span>
                  </Label>
                  <select
                    id="role"
                    value={formData.role}
                    onChange={(e) => handleInputChange('role', e.target.value as 'admin' | 'recruiter' | 'candidate')}
                    className="w-full h-10 px-3 rounded-md border border-input bg-background"
                    disabled={loading}
                    required
                  >
                    <option value="candidate">Candidate</option>
                    <option value="recruiter">Recruiter</option>
                    <option value="admin">Admin</option>
                  </select>
                  <div className="flex items-center space-x-2 mt-2">
                    {getRoleIcon(formData.role)}
                    <span className="text-sm text-muted-foreground">
                      {formData.role === 'admin' && "Full platform administration access"}
                      {formData.role === 'recruiter' && "Can manage jobs and candidates"}
                      {formData.role === 'candidate' && "Can apply for jobs and manage profile"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Contact Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Contact Information</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone" className="flex items-center space-x-2">
                      <Phone className="h-4 w-4" />
                      <span>Phone Number</span>
                    </Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => handleInputChange('phone', e.target.value)}
                      placeholder="+1 (555) 123-4567"
                      disabled={loading}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="location" className="flex items-center space-x-2">
                      <MapPin className="h-4 w-4" />
                      <span>Location</span>
                    </Label>
                    <Input
                      id="location"
                      type="text"
                      value={formData.location}
                      onChange={(e) => handleInputChange('location', e.target.value)}
                      placeholder="San Francisco, CA"
                      disabled={loading}
                    />
                  </div>
                </div>
              </div>

              {/* Organization Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Organization Information</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="tenantId" className="flex items-center space-x-2">
                      <Building className="h-4 w-4" />
                      <span>Tenant ID</span>
                    </Label>
                    <Input
                      id="tenantId"
                      type="text"
                      value={formData.tenantId}
                      onChange={(e) => handleInputChange('tenantId', e.target.value)}
                      placeholder="tech-company"
                      disabled={loading}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="companyId" className="flex items-center space-x-2">
                      <Building className="h-4 w-4" />
                      <span>Company ID</span>
                    </Label>
                    <Input
                      id="companyId"
                      type="text"
                      value={formData.companyId}
                      onChange={(e) => handleInputChange('companyId', e.target.value)}
                      placeholder="comp_001"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="department" className="flex items-center space-x-2">
                      <Briefcase className="h-4 w-4" />
                      <span>Department</span>
                    </Label>
                    <Input
                      id="department"
                      type="text"
                      value={formData.department}
                      onChange={(e) => handleInputChange('department', e.target.value)}
                      placeholder="Engineering"
                      disabled={loading}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="title" className="flex items-center space-x-2">
                      <Briefcase className="h-4 w-4" />
                      <span>Job Title</span>
                    </Label>
                    <Input
                      id="title"
                      type="text"
                      value={formData.title}
                      onChange={(e) => handleInputChange('title', e.target.value)}
                      placeholder="Software Engineer"
                      disabled={loading}
                    />
                  </div>
                </div>
              </div>

              {/* Default Password Info */}
              <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                <h3 className="font-medium text-blue-800 dark:text-blue-200 mb-2 flex items-center space-x-2">
                  <Shield className="h-4 w-4" />
                  <span>Default Password</span>
                </h3>
                <p className="text-sm text-blue-700 dark:text-blue-300 mb-2">
                  The user will be created with the default password: <code className="bg-blue-100 dark:bg-blue-900 px-2 py-1 rounded">Welcome2025!</code>
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400">
                  They will be required to change this password on their first login.
                </p>
              </div>

              {/* Submit Button */}
              <Button 
                type="submit" 
                className="w-full h-12 text-base" 
                disabled={loading}
              >
                {loading && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
                {loading ? "Creating User..." : "Create User Account"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
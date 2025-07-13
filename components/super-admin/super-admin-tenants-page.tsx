"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Building2,
  Plus,
  Search,
  MoreHorizontal,
  Edit,
  Trash2,
  Pause,
  Play,
  Users,
  Briefcase,
  ClipboardList,
  DollarSign,
  Calendar,
  AlertTriangle,
} from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import Link from "next/link"

interface Tenant {
  id: string
  companyName: string
  subscriptionStatus: string
  plan: string
  createdAt: string
  lastActive: string
  admins: string[]
  recruiters: string[]
  candidates: string[]
  settings: {
    maxUsers: number
    maxJobs: number
    featuresEnabled: string[]
  }
  billing: {
    monthlyPrice: number
    nextBillingDate: string
    paymentStatus: string
  }
  usage: {
    activeUsers: number
    jobsPosted: number
    testsAssigned: number
    storageUsed: string
  }
}

export function SuperAdminTenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [planFilter, setPlanFilter] = useState("all")
  const router = useRouter()

  useEffect(() => {
    fetchTenants()
  }, [])

  const fetchTenants = async () => {
    try {
      const response = await fetch("/api/super-admin/tenants")
      const data = await response.json()
      setTenants(data.tenants || [])
    } catch (error) {
      console.error("Failed to fetch tenants:", error)
      toast.error("Failed to load tenants")
    } finally {
      setLoading(false)
    }
  }

  const handleSuspendTenant = async (tenantId: string) => {
    try {
      const response = await fetch(`/api/super-admin/tenants/${tenantId}/suspend`, {
        method: "POST",
      })

      if (response.ok) {
        toast.success("Tenant suspended successfully")
        fetchTenants()
      } else {
        toast.error("Failed to suspend tenant")
      }
    } catch (error) {
      console.error("Failed to suspend tenant:", error)
      toast.error("Failed to suspend tenant")
    }
  }

  const handleActivateTenant = async (tenantId: string) => {
    try {
      const response = await fetch(`/api/super-admin/tenants/${tenantId}/activate`, {
        method: "POST",
      })

      if (response.ok) {
        toast.success("Tenant activated successfully")
        fetchTenants()
      } else {
        toast.error("Failed to activate tenant")
      }
    } catch (error) {
      console.error("Failed to activate tenant:", error)
      toast.error("Failed to activate tenant")
    }
  }

  const handleEditTenant = (tenantId: string) => {
    router.push(`/super-admin/tenants/${tenantId}/edit`)
  }

  const handleDeleteTenant = async (tenantId: string) => {
    if (confirm("Are you sure you want to delete this tenant? This action cannot be undone.")) {
      try {
        const response = await fetch(`/api/super-admin/tenants/${tenantId}/edit`, {
          method: "DELETE",
        })

        if (response.ok) {
          toast.success("Tenant deleted successfully")
          fetchTenants()
        } else {
          toast.error("Failed to delete tenant")
        }
      } catch (error) {
        console.error("Failed to delete tenant:", error)
        toast.error("Failed to delete tenant")
      }
    }
  }

  const filteredTenants = tenants.filter((tenant) => {
    const matchesSearch = tenant.companyName.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === "all" || tenant.subscriptionStatus === statusFilter
    const matchesPlan = planFilter === "all" || tenant.plan === planFilter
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
        return <DollarSign className="h-4 w-4 text-green-600" />
      case "overdue":
        return <AlertTriangle className="h-4 w-4 text-red-600" />
      case "trial":
        return <Calendar className="h-4 w-4 text-blue-600" />
      default:
        return <DollarSign className="h-4 w-4 text-gray-600" />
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
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Tenant Management</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage all companies using your platform</p>
        </div>
        <Button asChild>
          <Link href="/super-admin/tenants/create">
            <Plus className="h-4 w-4 mr-2" />
            Add Tenant
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search tenants..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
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

      {/* Tenants List */}
      <div className="space-y-4">
        {filteredTenants.map((tenant) => (
          <Card key={tenant.id}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <Building2 className="h-10 w-10 text-gray-400" />
                  <div>
                    <h3 className="text-lg font-semibold">{tenant.companyName}</h3>
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <div className="flex items-center">
                        <Users className="h-4 w-4 mr-1" />
                        {tenant.usage.activeUsers} users
                      </div>
                      <div className="flex items-center">
                        <Briefcase className="h-4 w-4 mr-1" />
                        {tenant.usage.jobsPosted} jobs
                      </div>
                      <div className="flex items-center">
                        <ClipboardList className="h-4 w-4 mr-1" />
                        {tenant.usage.testsAssigned} tests
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <div className="flex items-center space-x-2">
                      {getStatusBadge(tenant.subscriptionStatus)}
                      {getPlanBadge(tenant.plan)}
                    </div>
                    <div className="flex items-center mt-1 text-sm text-gray-600">
                      {getPaymentStatusIcon(tenant.billing.paymentStatus)}
                      <span className="ml-1">${tenant.billing.monthlyPrice}/mo</span>
                    </div>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem onClick={() => handleEditTenant(tenant.id)}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit Details
                      </DropdownMenuItem>
                      {tenant.subscriptionStatus === "active" ? (
                        <DropdownMenuItem onClick={() => handleSuspendTenant(tenant.id)} className="text-red-600">
                          <Pause className="h-4 w-4 mr-2" />
                          Suspend
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onClick={() => handleActivateTenant(tenant.id)} className="text-green-600">
                          <Play className="h-4 w-4 mr-2" />
                          Activate
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => handleDeleteTenant(tenant.id)} className="text-red-600">
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {/* Usage Details */}
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-600">Storage Used</p>
                  <p className="font-medium">{tenant.usage.storageUsed}</p>
                </div>
                <div>
                  <p className="text-gray-600">Last Active</p>
                  <p className="font-medium">{new Date(tenant.lastActive).toLocaleDateString()}</p>
                </div>
                <div>
                  <p className="text-gray-600">Created</p>
                  <p className="font-medium">{new Date(tenant.createdAt).toLocaleDateString()}</p>
                </div>
                <div>
                  <p className="text-gray-600">Next Billing</p>
                  <p className="font-medium">{new Date(tenant.billing.nextBillingDate).toLocaleDateString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredTenants.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No tenants found</h3>
            <p className="text-gray-600">No tenants match your current filters.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger
} from "@/components/ui/responsive-modal"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Building2, Plus, Search, Edit, Trash2, Globe, MapPin, Users, Calendar, AlertTriangle, Download } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { toast } from "sonner"

interface Company {
  id: string
  name: string
  location: string
  industry: string
  description: string
  website: string
  size: string
  founded: string
  companySize?: string
  tenantId?: string
  createdAt: string
  updatedAt: string
}

export function AdminCompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [industryFilter, setIndustryFilter] = useState("all")
  const [isCreateCompanyOpen, setIsCreateCompanyOpen] = useState(false)
  const [isEditCompanyOpen, setIsEditCompanyOpen] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [newCompany, setNewCompany] = useState({
    name: "",
    location: "",
    industry: "",
    description: "",
    website: "",
    size: "",
    founded: "",
  })
  const [companyUrl, setCompanyUrl] = useState("")
  const [isExtracting, setIsExtracting] = useState(false)

  useEffect(() => {
    fetchCompanies()
  }, [])

  const fetchCompanies = async () => {
    try {
      const response = await fetch("/api/companies")
      const data = await response.json()
      
      if (response.ok) {
        // API returns { companies: [...], total: number, currentUser: {...} }
        setCompanies(data.companies || [])
      } else {
        console.error("API Error:", data.error)
        toast.error(data.error || "Failed to load companies")
        setCompanies([])
      }
    } catch (error) {
      console.error("Failed to fetch companies:", error)
      toast.error("Failed to load companies")
      setCompanies([])
    } finally {
      setLoading(false)
    }
  }

  const handleCreateCompany = async () => {
    try {
      const response = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newCompany),
      })

      const data = await response.json()

      if (response.ok) {
        // API returns { success: true, message: string, company: {...} }
        const newCompanyData = data.company
        setCompanies([newCompanyData, ...companies])
        setNewCompany({
          name: "",
          location: "",
          industry: "",
          description: "",
          website: "",
          size: "",
          founded: "",
        })
        setIsCreateCompanyOpen(false)
        toast.success(data.message || "Company created successfully!")
      } else {
        console.error("API Error:", data.error)
        toast.error(data.error || "Failed to create company")
      }
    } catch (error) {
      console.error("Failed to create company:", error)
      toast.error("Failed to create company")
    }
  }

  const handleEditCompany = async () => {
    if (!selectedCompany) return

    try {
      const response = await fetch(`/api/companies/${selectedCompany.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selectedCompany),
      })

      if (response.ok) {
        const updatedCompany = await response.json()
        setCompanies(Array.isArray(companies) ? companies.map((c) => (c.id === updatedCompany.id ? updatedCompany : c)) : [])
        setIsEditCompanyOpen(false)
        setSelectedCompany(null)
        toast.success("Company updated successfully!")
      } else {
        const data = await response.json()
        console.error("API Error:", data.error)
        toast.error(data.error || "Failed to update company")
      }
    } catch (error) {
      console.error("Failed to update company:", error)
      toast.error("Failed to update company")
    }
  }

  const handleDeleteCompany = async () => {
    if (!companyToDelete) return

    setIsDeleting(true)
    try {
      const response = await fetch(`/api/companies/${companyToDelete.id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        setCompanies(Array.isArray(companies) ? companies.filter((c) => c.id !== companyToDelete.id) : [])
        toast.success("Company deleted successfully!")
        setIsDeleteModalOpen(false)
        setCompanyToDelete(null)
      } else {
        const data = await response.json()
        console.error("API Error:", data.error)
        toast.error(data.error || "Failed to delete company")
      }
    } catch (error) {
      console.error("Failed to delete company:", error)
      toast.error("Failed to delete company")
    } finally {
      setIsDeleting(false)
    }
  }

  const handleGetCompanyDetails = async () => {
    if (!companyUrl.trim()) {
      toast.error("Please enter a company URL")
      return
    }

    setIsExtracting(true)
    try {
      const response = await fetch("/api/companies/extract-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyUrl: companyUrl.trim() }),
      })

      const data = await response.json()

      if (response.ok && data.success) {
        const companyData = data.companyData

        // Auto-fill the form with extracted data
        setNewCompany({
          name: companyData.name || "",
          location: companyData.location || companyData.headquarters || "",
          industry: companyData.industry || "",
          description: companyData.description || "",
          website: companyData.website || companyUrl.trim(),
          size: companyData.employeeCount || companyData.size || "",
          founded: companyData.founded || "",
        })

        toast.success(`Company details extracted successfully! (${data.confidence}% confidence)`)
        setCompanyUrl("")
      } else {
        toast.error(data.error || "Failed to extract company details")
      }
    } catch (error) {
      console.error("Failed to extract company details:", error)
      toast.error("Failed to extract company details")
    } finally {
      setIsExtracting(false)
    }
  }

  const openDeleteModal = (company: Company) => {
    setCompanyToDelete(company)
    setIsDeleteModalOpen(true)
  }

  const filteredCompanies = Array.isArray(companies) ? companies.filter((company) => {
    const matchesSearch =
      company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      company.location.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesIndustry = industryFilter === "all" || company.industry === industryFilter
    return matchesSearch && matchesIndustry
  }) : []

  const industries = Array.isArray(companies) ? [...new Set(companies.map((c) => c.industry))] : []

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Company Management</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage companies in the platform</p>
        </div>
        <ResponsiveModal open={isCreateCompanyOpen} onOpenChange={setIsCreateCompanyOpen}>
          <ResponsiveModalTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Company
            </Button>
          </ResponsiveModalTrigger>
          <ResponsiveModalContent className="max-w-2xl">
            <ResponsiveModalHeader>
              <ResponsiveModalTitle>Add New Company</ResponsiveModalTitle>
            </ResponsiveModalHeader>
            <div className="space-y-4">
              {/* Company URL extraction section */}
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <Label htmlFor="company-url" className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  Auto-fill from Company URL
                </Label>
                <p className="text-xs text-blue-700 dark:text-blue-300 mb-3">
                  Enter a company website URL to automatically extract and fill company details
                </p>
                <div className="flex gap-2">
                  <Input
                    id="company-url"
                    value={companyUrl}
                    onChange={(e) => setCompanyUrl(e.target.value)}
                    placeholder="https://company.com"
                    className="flex-1"
                  />
                  <Button
                    onClick={handleGetCompanyDetails}
                    disabled={isExtracting}
                    variant="outline"
                    size="sm"
                  >
                    {isExtracting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary mr-2"></div>
                        Extracting...
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4 mr-2" />
                        Get Details
                      </>
                    )}
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Company Name</Label>
                  <Input
                    id="name"
                    value={newCompany.name}
                    onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                    placeholder="Enter company name"
                  />
                </div>
                <div>
                  <Label htmlFor="industry">Industry</Label>
                  <Input
                    id="industry"
                    value={newCompany.industry}
                    onChange={(e) => setNewCompany({ ...newCompany, industry: e.target.value })}
                    placeholder="e.g. Software Development"
                  />
                </div>
                <div>
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    value={newCompany.location}
                    onChange={(e) => setNewCompany({ ...newCompany, location: e.target.value })}
                    placeholder="e.g. San Francisco, CA"
                  />
                </div>
                <div>
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    value={newCompany.website}
                    onChange={(e) => setNewCompany({ ...newCompany, website: e.target.value })}
                    placeholder="https://company.com"
                  />
                </div>
                <div>
                  <Label htmlFor="size">Company Size</Label>
                  <Select
                    value={newCompany.size}
                    onValueChange={(value) => setNewCompany({ ...newCompany, size: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select size" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1-10">1-10 employees</SelectItem>
                      <SelectItem value="11-50">11-50 employees</SelectItem>
                      <SelectItem value="51-100">51-100 employees</SelectItem>
                      <SelectItem value="101-500">101-500 employees</SelectItem>
                      <SelectItem value="501-1000">501-1000 employees</SelectItem>
                      <SelectItem value="1000+">1000+ employees</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="founded">Founded Year</Label>
                  <Input
                    id="founded"
                    value={newCompany.founded}
                    onChange={(e) => setNewCompany({ ...newCompany, founded: e.target.value })}
                    placeholder="e.g. 2015"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={newCompany.description}
                  onChange={(e) => setNewCompany({ ...newCompany, description: e.target.value })}
                  placeholder="Brief description of the company..."
                  rows={3}
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setIsCreateCompanyOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateCompany}>Create Company</Button>
              </div>
            </div>
          </ResponsiveModalContent>
        </ResponsiveModal>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Building2 className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Companies</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{companies.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Industries</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{industries.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Calendar className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">This Month</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {companies.filter((c) => new Date(c.createdAt).getMonth() === new Date().getMonth()).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Companies</CardTitle>
          <CardDescription>Manage all companies in the platform</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search companies..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={industryFilter} onValueChange={setIndustryFilter}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Industries</SelectItem>
                {industries.map((industry) => (
                  <SelectItem key={industry} value={industry}>
                    {industry}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCompanies.map((company) => (
              <Card key={company.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="font-semibold text-lg">{company.name}</h3>
                      <p className="text-sm text-gray-600">{company.industry}</p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem
                          onClick={() => {
                            setSelectedCompany(company)
                            setIsEditCompanyOpen(true)
                          }}
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-red-600" onClick={() => openDeleteModal(company)}>
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-gray-600">
                      <MapPin className="h-3 w-3 mr-2" />
                      <span>{company.location}</span>
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <Users className="h-3 w-3 mr-2" />
                      <span>{company.size} employees</span>
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <Calendar className="h-3 w-3 mr-2" />
                      <span>Founded {company.founded}</span>
                    </div>
                    {company.website && (
                      <div className="flex items-center text-sm text-gray-600">
                        <Globe className="h-3 w-3 mr-2" />
                        <a
                          href={company.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          Website
                        </a>
                      </div>
                    )}
                  </div>

                  <p className="text-sm text-gray-600 line-clamp-2">{company.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {filteredCompanies.length === 0 && (
            <div className="text-center py-10">
              <Building2 className="h-12 w-12 mx-auto text-gray-400" />
              <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">No companies found</h3>
              <p className="mt-1 text-gray-600">Try adjusting your search criteria.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Company Dialog */}
      <ResponsiveModal open={isEditCompanyOpen} onOpenChange={setIsEditCompanyOpen}>
        <ResponsiveModalContent className="max-w-2xl">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle>Edit Company</ResponsiveModalTitle>
          </ResponsiveModalHeader>
          {selectedCompany && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-name">Company Name</Label>
                  <Input
                    id="edit-name"
                    value={selectedCompany.name}
                    onChange={(e) => setSelectedCompany({ ...selectedCompany, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="edit-industry">Industry</Label>
                  <Input
                    id="edit-industry"
                    value={selectedCompany.industry}
                    onChange={(e) => setSelectedCompany({ ...selectedCompany, industry: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="edit-location">Location</Label>
                  <Input
                    id="edit-location"
                    value={selectedCompany.location}
                    onChange={(e) => setSelectedCompany({ ...selectedCompany, location: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="edit-website">Website</Label>
                  <Input
                    id="edit-website"
                    value={selectedCompany.website}
                    onChange={(e) => setSelectedCompany({ ...selectedCompany, website: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="edit-size">Company Size</Label>
                  <Select
                    value={selectedCompany.size}
                    onValueChange={(value) => setSelectedCompany({ ...selectedCompany, size: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1-10">1-10 employees</SelectItem>
                      <SelectItem value="11-50">11-50 employees</SelectItem>
                      <SelectItem value="51-100">51-100 employees</SelectItem>
                      <SelectItem value="101-500">101-500 employees</SelectItem>
                      <SelectItem value="501-1000">501-1000 employees</SelectItem>
                      <SelectItem value="1000+">1000+ employees</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="edit-founded">Founded Year</Label>
                  <Input
                    id="edit-founded"
                    value={selectedCompany.founded}
                    onChange={(e) => setSelectedCompany({ ...selectedCompany, founded: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  value={selectedCompany.description}
                  onChange={(e) => setSelectedCompany({ ...selectedCompany, description: e.target.value })}
                  rows={3}
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setIsEditCompanyOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleEditCompany}>Update Company</Button>
              </div>
            </div>
          )}
        </ResponsiveModalContent>
      </ResponsiveModal>

      {/* Delete Company Confirmation Modal */}
      <ResponsiveModal open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <ResponsiveModalContent className="max-w-md">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Delete Company
            </ResponsiveModalTitle>
          </ResponsiveModalHeader>
          <div className="space-y-4">
            <p className="text-gray-600 dark:text-gray-400">
              Are you sure you want to delete <strong>{companyToDelete?.name}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-end space-x-2">
              <Button 
                variant="outline" 
                onClick={() => {
                  setIsDeleteModalOpen(false)
                  setCompanyToDelete(null)
                }}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                onClick={handleDeleteCompany}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Delete Company"}
              </Button>
            </div>
          </div>
        </ResponsiveModalContent>
      </ResponsiveModal>
    </div>
  )
}

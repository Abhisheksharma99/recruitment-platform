"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FileText, Search, Download, MessageSquare } from "lucide-react"

interface Application {
  id: string
  candidateName: string
  candidateEmail: string
  candidatePhone: string
  jobTitle: string
  status: string
  appliedDate: string
  stage: string
  score?: number
  resume?: string
  coverLetter?: string
}

const AVATAR_TINTS = [
  "bg-primary-soft text-primary",
  "bg-violet-soft text-violet",
  "bg-success-soft text-success",
  "bg-warning-soft text-warning",
]

const statusToneFor = (status: string): StatusTone => {
  switch (status) {
    case "screening":
      return "warning"
    case "interview":
      return "violet"
    case "offer":
      return "accent"
    case "hired":
      return "success"
    case "rejected":
      return "danger"
    default:
      return "neutral"
  }
}

const statusLabel = (status: string) => (status ? status.charAt(0).toUpperCase() + status.slice(1) : "Unknown")

export function RecruiterApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  useEffect(() => {
    fetchApplications()
  }, [])

  const fetchApplications = async () => {
    try {
      const response = await fetch('/api/recruiter/applications', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error(`Failed to fetch applications: ${response.statusText}`)
      }

      const data = await response.json()
      setApplications(data.applications || [])
    } catch (error) {
      console.error("Failed to fetch applications:", error)
    } finally {
      setLoading(false)
    }
  }

  const filteredApplications = applications.filter((app) => {
    const matchesSearch =
      app.candidateName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.jobTitle.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === "all" || app.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const handleStatusChange = async (applicationId: string, newStatus: string) => {
    try {
      const response = await fetch(`/api/applications/${applicationId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      })

      if (!response.ok) {
        throw new Error('Failed to update status')
      }

      // Update local state
      setApplications(applications.map((app) => (app.id === applicationId ? { ...app, status: newStatus } : app)))
    } catch (error) {
      console.error('Failed to update application status:', error)
      // Optionally show an error message to the user
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">Applications</h1>
        <p className="text-meta text-muted-foreground">Review and manage candidate applications</p>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-border-subtle">
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Total</p>
            <p className="text-xl font-semibold">{applications.length}</p>
            <p className="text-meta text-faint">All applications</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">In review</p>
            <p className="text-xl font-semibold">
              {applications.filter((a) => a.status === "screening" || a.status === "interview").length}
            </p>
            <p className="text-meta text-faint">Screening + interview</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Offers</p>
            <p className="text-xl font-semibold">{applications.filter((a) => a.status === "offer").length}</p>
            <p className="text-meta text-faint">Extended</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Rejected</p>
            <p className="text-xl font-semibold">{applications.filter((a) => a.status === "rejected").length}</p>
            <p className="text-meta text-faint">Closed out</p>
          </div>
        </div>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle px-4 py-2.5">
          <h2 className="section-header flex-1">Application pipeline</h2>
          <div className="relative w-56">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint h-3.5 w-3.5" />
            <Input
              placeholder="Search applications..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-8 pl-8 text-[12.5px]"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-36 text-[12.5px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="screening">Screening</SelectItem>
              <SelectItem value="interview">Interview</SelectItem>
              <SelectItem value="offer">Offer</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="hired">Hired</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-surface-subtle">
                <th className="table-header-micro text-faint text-left px-4 py-2">Candidate</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Position</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Applied</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Match</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Status</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Move to</th>
                <th className="table-header-micro text-faint text-right px-4 py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredApplications.map((application, index) => (
                <tr key={application.id} className="hover:bg-surface-subtle transition-colors duration-150">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-medium ${AVATAR_TINTS[index % AVATAR_TINTS.length]}`}
                      >
                        {application.candidateName.charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium truncate">{application.candidateName}</p>
                        <p className="text-meta text-muted-foreground truncate">
                          {application.candidateEmail} · {application.candidatePhone}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-[13px]">{application.jobTitle}</td>
                  <td className="px-4 py-2.5 text-meta text-muted-foreground whitespace-nowrap">
                    {new Date(application.appliedDate).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2.5 text-[13px] whitespace-nowrap">
                    {application.score ? (
                      <span className="font-medium text-primary">{application.score}%</span>
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge tone={statusToneFor(application.status)} label={statusLabel(application.status)} />
                  </td>
                  <td className="px-4 py-2.5">
                    <Select
                      value={application.status}
                      onValueChange={(value) => handleStatusChange(application.id, value)}
                    >
                      <SelectTrigger className="h-8 w-28 text-[12.5px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="screening">Screening</SelectItem>
                        <SelectItem value="interview">Interview</SelectItem>
                        <SelectItem value="offer">Offer</SelectItem>
                        <SelectItem value="rejected">Rejected</SelectItem>
                        <SelectItem value="hired">Hired</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="sm" className="h-8 text-[12.5px]">
                        <Download className="h-3.5 w-3.5 mr-1.5" />
                        Resume
                      </Button>
                      <Button variant="outline" size="sm" className="h-8 text-[12.5px]">
                        <MessageSquare className="h-3.5 w-3.5 mr-1.5" />
                        Message
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredApplications.length === 0 && (
            <div className="flex flex-col items-center py-12 text-center">
              <FileText className="h-8 w-8 text-faint mb-3" />
              <p className="text-[13px] font-medium">No applications found</p>
              <p className="text-meta text-muted-foreground mt-1">
                {searchTerm || statusFilter !== "all"
                  ? "Nothing matches the current search and status filters."
                  : "Applications will appear here as candidates apply to your jobs."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

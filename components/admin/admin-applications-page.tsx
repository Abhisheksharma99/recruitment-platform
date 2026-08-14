"use client"

import { useState, useEffect } from "react"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge"
import { FileText, Search } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface Application {
  id: string
  candidateId: string
  candidateName: string
  candidateEmail: string
  jobId: string
  jobTitle: string
  tenantId: string
  status: string
  resumeUrl?: string
  coverLetter?: string
  aiMatchScore?: number
  cultureFitScore?: number
  pipeline: any
  appliedAt: string
  updatedAt: string
  companyName?: string
}

const AVATAR_TINTS = [
  "bg-primary-soft text-primary",
  "bg-violet-soft text-violet",
  "bg-success-soft text-success",
  "bg-warning-soft text-warning",
]

const statusToneFor = (status: string): StatusTone => {
  switch (status) {
    case "applied":
      return "accent"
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

export function AdminApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  useEffect(() => {
    fetchApplications()
  }, [])

  const fetchApplications = async () => {
    try {
      const response = await fetch("/api/applications")
      const data = await response.json()

      if (response.ok) {
        // API returns { applications: [...], total: number, currentUser: {...} }
        setApplications(data.applications || [])
      } else {
        console.error("API Error:", data.error)
        setApplications([])
      }
    } catch (error) {
      console.error("Failed to fetch applications:", error)
      setApplications([])
    } finally {
      setLoading(false)
    }
  }

  const filteredApplications = applications.filter((app) => {
    const matchesSearch =
      (app.candidateName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (app.jobTitle || "").toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === "all" || app.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const getStageDisplay = (pipeline: any) => {
    if (pipeline && typeof pipeline === 'object' && pipeline.stage) {
      return pipeline.stage.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase())
    }
    return "Initial"
  }

  const stats = {
    total: applications.length,
    applied: applications.filter((a) => a.status === "applied").length,
    screening: applications.filter((a) => a.status === "screening").length,
    interview: applications.filter((a) => a.status === "interview").length,
    offer: applications.filter((a) => a.status === "offer").length,
    hired: applications.filter((a) => a.status === "hired").length,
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
        <p className="text-meta text-muted-foreground">Monitor and manage job applications across all positions</p>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="grid grid-cols-2 sm:grid-cols-5 divide-x divide-border-subtle">
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Total</p>
            <p className="text-xl font-semibold">{stats.total}</p>
            <p className="text-meta text-faint">All applications</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Applied</p>
            <p className="text-xl font-semibold">{stats.applied + stats.screening}</p>
            <p className="text-meta text-faint">Incl. screening</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Interview</p>
            <p className="text-xl font-semibold">{stats.interview}</p>
            <p className="text-meta text-faint">In progress</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Offers</p>
            <p className="text-xl font-semibold">{stats.offer}</p>
            <p className="text-meta text-faint">Extended</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Hired</p>
            <p className="text-xl font-semibold">{stats.hired}</p>
            <p className="text-meta text-faint">Closed won</p>
          </div>
        </div>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle px-4 py-2.5">
          <h2 className="section-header flex-1">All applications</h2>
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
              <SelectItem value="applied">Applied</SelectItem>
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
                <th className="table-header-micro text-faint text-left px-4 py-2">Stage</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">AI match</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Applied</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Status</th>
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
                        {(application.candidateName || "U").charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium truncate">
                          {application.candidateName || "Unknown Candidate"}
                        </p>
                        <p className="text-meta text-muted-foreground truncate">
                          {application.candidateEmail || "No email"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="text-[13px] truncate">{application.jobTitle || "No job title"}</p>
                    {application.companyName && (
                      <p className="text-meta text-faint truncate">{application.companyName}</p>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-[13px] whitespace-nowrap">{getStageDisplay(application.pipeline)}</td>
                  <td className="px-4 py-2.5 text-[13px] whitespace-nowrap">
                    {application.aiMatchScore ? (
                      <span className="font-medium text-primary">{Math.round(application.aiMatchScore)}%</span>
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-meta text-muted-foreground whitespace-nowrap">
                    {new Date(application.appliedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge tone={statusToneFor(application.status)} label={statusLabel(application.status)} />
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

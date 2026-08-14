"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Clock, ExternalLink, Calendar } from "lucide-react"
import { toast } from "sonner"
import { formatDistanceToNow } from "date-fns"
import Link from "next/link"
import { ResponsiveTable, createColumns } from "@/components/ui/responsive-table"

interface TestAssignment {
  id: string
  uuid: string
  type: string
  difficulty: string
  role: string
  duration: number
  status: string
  testLink: string
  assignedByName: string
  expiresAt: string
  createdAt: string
  completedAt?: string
  score?: number
  jobTitle?: string
}

export function CandidateTestsPage() {
  const [tests, setTests] = useState<TestAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<"all" | "pending" | "completed" | "expired">("all")

  useEffect(() => {
    fetchTests()
  }, [])

  const fetchTests = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/tests/assign")

      if (response.ok) {
        const data = await response.json()
        setTests(data || [])
      } else {
        toast.error("Failed to load tests")
      }
    } catch (error) {
      console.error("Error fetching tests:", error)
      toast.error("Error loading tests")
    } finally {
      setLoading(false)
    }
  }

  const getDifficultyBadge = (difficulty: string) => {
    switch (difficulty) {
      case "junior":
        return <StatusBadge tone="neutral" label="Junior" />
      case "mid":
        return <StatusBadge tone="accent" label="Mid-level" />
      case "senior":
        return <StatusBadge tone="violet" label="Senior" />
      default:
        return <StatusBadge tone="neutral" label={difficulty} />
    }
  }

  const filteredTests = tests.filter(test => {
    if (filter === "all") return true
    return test.status === filter
  })

  const pendingCount = tests.filter(t => t.status === "pending").length
  const completedCount = tests.filter(t => t.status === "completed").length
  const expiredCount = tests.filter(t => t.status === "expired").length

  if (loading) {
    return (
      <div className="container mx-auto py-6 space-y-4">
        <div>
          <h1 className="page-title text-foreground">My Tests & Assessments</h1>
          <p className="text-[12.5px] text-muted-foreground">View and take your assigned tests</p>
        </div>
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    )
  }

  const kpis = [
    { key: "pending" as const, label: "Pending tests", value: pendingCount, context: "awaiting completion" },
    { key: "completed" as const, label: "Completed", value: completedCount, context: "tests finished" },
    { key: "expired" as const, label: "Expired", value: expiredCount, context: "window closed" },
  ]

  const filterPills = [
    { key: "all" as const, label: `All (${tests.length})` },
    { key: "pending" as const, label: `Pending (${pendingCount})` },
    { key: "completed" as const, label: `Completed (${completedCount})` },
    { key: "expired" as const, label: `Expired (${expiredCount})` },
  ]

  return (
    <div className="container mx-auto py-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title text-foreground">My Tests & Assessments</h1>
          <p className="text-[12.5px] text-muted-foreground">View and take your assigned tests</p>
        </div>
      </div>

      {/* KPI strip: one bordered container, internal border-separated cells */}
      <div className="grid grid-cols-1 md:grid-cols-3 rounded-lg border bg-card divide-y divide-border-subtle md:divide-y-0 md:divide-x">
        {kpis.map((kpi) => (
          <button
            key={kpi.key}
            type="button"
            onClick={() => setFilter(kpi.key)}
            className="px-4 py-3 text-left hover:bg-surface-subtle transition-colors duration-150"
          >
            <p className="table-header-micro text-faint">{kpi.label}</p>
            <p className="text-xl font-semibold text-foreground">{kpi.value}</p>
            <p className="text-meta text-muted-foreground">{kpi.context}</p>
          </button>
        ))}
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {filterPills.map((pill) => (
          <button
            key={pill.key}
            type="button"
            onClick={() => setFilter(pill.key)}
            className={`inline-flex items-center rounded-[14px] border px-3 h-8 text-[12.5px] transition-colors duration-150 ${
              filter === pill.key
                ? "bg-accent text-accent-foreground border-primary-soft-border"
                : "bg-card text-muted-foreground hover:bg-surface-subtle"
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Tests Table */}
      <Card>
        <CardHeader className="border-b px-4 py-2.5">
          <CardTitle className="section-header">Tests</CardTitle>
          <CardDescription className="text-meta">
            {filteredTests.length === 0
              ? "No tests found"
              : `Showing ${filteredTests.length} test${filteredTests.length !== 1 ? "s" : ""}`}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4">
          <ResponsiveTable
            columns={createColumns<TestAssignment>([
              {
                key: 'testDetails',
                label: 'Test Details',
                mobileOrder: 1,
                render: (test) => (
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium text-foreground">{test.role}</span>
                    {test.jobTitle && (
                      <span className="text-meta text-muted-foreground">{test.jobTitle}</span>
                    )}
                  </div>
                )
              },
              {
                key: 'type',
                label: 'Type',
                mobileOrder: 2,
                render: (test) => (
                  <Badge variant="outline" className="rounded-[5px] text-[11px] font-normal">{test.type.toUpperCase()}</Badge>
                )
              },
              {
                key: 'difficulty',
                label: 'Difficulty',
                mobileOrder: 3,
                render: (test) => getDifficultyBadge(test.difficulty)
              },
              {
                key: 'duration',
                label: 'Duration',
                mobileOrder: 4,
                render: (test) => (
                  <div className="flex items-center gap-1 text-[12.5px]">
                    <Clock className="h-3 w-3 text-faint" />
                    <span>{test.duration} min</span>
                  </div>
                )
              },
              {
                key: 'status',
                label: 'Status',
                mobileOrder: 5,
                render: (test) => <StatusBadge label={test.status} className="capitalize" />
              },
              {
                key: 'assignedBy',
                label: 'Assigned By',
                mobileOrder: 6,
                render: (test) => test.assignedByName
              },
              {
                key: 'assignedDate',
                label: 'Assigned Date',
                mobileOrder: 7,
                render: (test) => (
                  <div className="flex items-center gap-1 text-meta text-muted-foreground">
                    <Calendar className="h-3 w-3 text-faint" />
                    <span>{formatDistanceToNow(new Date(test.createdAt), { addSuffix: true })}</span>
                  </div>
                )
              },
              {
                key: 'expires',
                label: 'Expires',
                mobileOrder: 8,
                render: (test) => (
                  <span className="text-meta text-muted-foreground">
                    {formatDistanceToNow(new Date(test.expiresAt), { addSuffix: true })}
                  </span>
                )
              },
              {
                key: 'action',
                label: 'Action',
                mobileOrder: 9,
                render: (test) => (
                  test.status === "pending" ? (
                    <Link href={`/test/${test.uuid}`}>
                      <Button size="sm" className="h-8 text-[12.5px]">
                        <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                        Take Test
                      </Button>
                    </Link>
                  ) : test.status === "completed" ? (
                    <div className="flex flex-col items-end gap-1">
                      {/* TODO(design): no pass/fail flag or time-used in data — showing score only */}
                      {test.score !== null && test.score !== undefined && (
                        <StatusBadge tone="success" label={`Score: ${test.score}%`} />
                      )}
                      <span className="text-meta text-faint">
                        {formatDistanceToNow(new Date(test.completedAt!), { addSuffix: true })}
                      </span>
                    </div>
                  ) : (
                    <StatusBadge tone="neutral" label="Expired" />
                  )
                )
              }
            ])}
            data={filteredTests}
            getRowKey={(test) => test.id}
            mobileCardTitle={(test) => test.role}
            mobileCardSubtitle={(test) => test.type.toUpperCase()}
            emptyMessage={filter === "all" ? "You don't have any assigned tests yet." : `No ${filter} tests found.`}
          />
        </CardContent>
      </Card>
    </div>
  )
}

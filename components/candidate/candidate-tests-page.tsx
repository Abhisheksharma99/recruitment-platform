"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Clock, ExternalLink, Calendar, CheckCircle, XCircle, Timer } from "lucide-react"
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

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">Pending</Badge>
      case "completed":
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Completed</Badge>
      case "expired":
        return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">Expired</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getDifficultyBadge = (difficulty: string) => {
    switch (difficulty) {
      case "junior":
        return <Badge variant="secondary">Junior</Badge>
      case "mid":
        return <Badge variant="default">Mid-level</Badge>
      case "senior":
        return <Badge variant="destructive">Senior</Badge>
      default:
        return <Badge>{difficulty}</Badge>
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
      <div className="container mx-auto py-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading tests...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">My Tests & Assessments</h1>
          <p className="text-muted-foreground">View and take your assigned tests</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setFilter("pending")}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Tests</CardTitle>
            <Timer className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingCount}</div>
            <p className="text-xs text-muted-foreground">Tests awaiting completion</p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setFilter("completed")}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedCount}</div>
            <p className="text-xs text-muted-foreground">Tests completed</p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setFilter("expired")}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expired</CardTitle>
            <XCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{expiredCount}</div>
            <p className="text-xs text-muted-foreground">Tests expired</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Buttons */}
      <div className="flex gap-2">
        <Button
          variant={filter === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("all")}
        >
          All ({tests.length})
        </Button>
        <Button
          variant={filter === "pending" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("pending")}
        >
          Pending ({pendingCount})
        </Button>
        <Button
          variant={filter === "completed" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("completed")}
        >
          Completed ({completedCount})
        </Button>
        <Button
          variant={filter === "expired" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("expired")}
        >
          Expired ({expiredCount})
        </Button>
      </div>

      {/* Tests Table */}
      <Card>
        <CardHeader>
          <CardTitle>Tests</CardTitle>
          <CardDescription>
            {filteredTests.length === 0
              ? "No tests found"
              : `Showing ${filteredTests.length} test${filteredTests.length !== 1 ? "s" : ""}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveTable
            columns={createColumns<TestAssignment>([
              {
                key: 'testDetails',
                label: 'Test Details',
                mobileOrder: 1,
                render: (test) => (
                  <div className="flex flex-col">
                    <span className="font-medium">{test.role}</span>
                    {test.jobTitle && (
                      <span className="text-sm text-muted-foreground">{test.jobTitle}</span>
                    )}
                  </div>
                )
              },
              {
                key: 'type',
                label: 'Type',
                mobileOrder: 2,
                render: (test) => (
                  <Badge variant="outline">{test.type.toUpperCase()}</Badge>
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
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>{test.duration} min</span>
                  </div>
                )
              },
              {
                key: 'status',
                label: 'Status',
                mobileOrder: 5,
                render: (test) => getStatusBadge(test.status)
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
                  <div className="flex items-center gap-1 text-sm">
                    <Calendar className="h-3 w-3" />
                    <span>{formatDistanceToNow(new Date(test.createdAt), { addSuffix: true })}</span>
                  </div>
                )
              },
              {
                key: 'expires',
                label: 'Expires',
                mobileOrder: 8,
                render: (test) => (
                  <span className="text-sm">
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
                      <Button size="sm">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Take Test
                      </Button>
                    </Link>
                  ) : test.status === "completed" ? (
                    <div className="flex flex-col items-end gap-1">
                      {test.score !== null && test.score !== undefined && (
                        <Badge variant="outline" className="bg-green-50">
                          Score: {test.score}%
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(test.completedAt!), { addSuffix: true })}
                      </span>
                    </div>
                  ) : (
                    <Badge variant="secondary">Expired</Badge>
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

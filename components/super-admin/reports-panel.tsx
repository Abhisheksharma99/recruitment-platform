"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  FileText,
  Download,
  Calendar,
  Filter,
  Play,
  Loader2,
  CheckCircle2,
  BarChart3,
  DollarSign,
  Users,
  CreditCard,
  Layers,
  Shield,
  Briefcase,
  TrendingUp
} from "lucide-react"
import { format } from "date-fns"
import { toast } from "sonner"
import { StatusBadge } from "@/components/ui/status-badge"

interface ReportType {
  id: string
  name: string
  description: string
  category: string
  exportFormats: string[]
}

export function ReportsPanel() {
  const [reportTypes, setReportTypes] = useState<ReportType[]>([])
  const [selectedReport, setSelectedReport] = useState<string>("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [generating, setGenerating] = useState(false)
  const [reportData, setReportData] = useState<any>(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    fetchReportTypes()
  }, [])

  const fetchReportTypes = async () => {
    try {
      const response = await fetch("/api/super-admin/reports", {
        credentials: 'include'
      })
      const data = await response.json()
      setReportTypes(data.reportTypes)
    } catch (error) {
      console.error("Failed to fetch report types:", error)
      toast.error("Failed to load report types")
    }
  }

  const handleGenerateReport = async () => {
    if (!selectedReport) {
      toast.error("Please select a report type")
      return
    }

    setGenerating(true)
    setReportData(null)

    try {
      const response = await fetch("/api/super-admin/reports", {
        credentials: 'include',
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportType: selectedReport,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          filters: {}
        })
      })

      const data = await response.json()

      if (response.ok) {
        setReportData(data)
        toast.success("Report generated successfully")
      } else {
        toast.error(data.error || "Failed to generate report")
      }
    } catch (error) {
      console.error("Report generation error:", error)
      toast.error("Failed to generate report")
    } finally {
      setGenerating(false)
    }
  }

  const handleExport = async (format: string) => {
    if (!reportData) {
      toast.error("No report data to export")
      return
    }

    setExporting(true)

    try {
      const response = await fetch("/api/super-admin/reports/export", {
        credentials: 'include',
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportData: reportData.data,
          format,
          reportType: selectedReport
        })
      })

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${selectedReport}-${format}-${new Date().toISOString().split('T')[0]}.${format}`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        window.URL.revokeObjectURL(url)

        toast.success(`Report exported as ${format.toUpperCase()}`)
      } else {
        toast.error("Failed to export report")
      }
    } catch (error) {
      console.error("Export error:", error)
      toast.error("Failed to export report")
    } finally {
      setExporting(false)
    }
  }

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "tenants":
 return <BarChart3 className="h-5 w-5" />
      case "revenue":
 return <DollarSign className="h-5 w-5" />
      case "users":
 return <Users className="h-5 w-5" />
      case "subscriptions":
 return <CreditCard className="h-5 w-5" />
      case "features":
 return <Layers className="h-5 w-5" />
      case "security":
 return <Shield className="h-5 w-5" />
      case "jobs":
 return <Briefcase className="h-5 w-5" />
      case "growth":
 return <TrendingUp className="h-5 w-5" />
      default:
 return <FileText className="h-5 w-5" />
    }
  }

  const selectedReportType = reportTypes.find(r => r.id === selectedReport)

  const renderReportData = () => {
    if (!reportData) return null

    const data = reportData.data

    switch (selectedReport) {
      case 'tenants-overview':
        return (
 <div className="space-y-6">
 <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border-subtle rounded-lg border bg-card">
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Total Tenants</p>
 <p className="text-xl font-semibold">{data.summary.totalTenants}</p>
 <p className="text-meta text-muted-foreground">Across the platform</p>
              </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Active Tenants</p>
 <p className="text-xl font-semibold text-success">{data.summary.activeTenants}</p>
 <p className="text-meta text-muted-foreground">Currently active</p>
              </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Total Users</p>
 <p className="text-xl font-semibold">{data.summary.totalUsers}</p>
 <p className="text-meta text-muted-foreground">All tenant users</p>
              </div>
            </div>

 <div className="rounded-lg border bg-card">
 <h3 className="section-header border-b px-4 py-2.5">Tenants Details</h3>
 <div className="overflow-x-auto">
 <table className="w-full text-sm">
 <thead className="bg-surface-subtle">
 <tr className="text-left">
 <th className="table-header-micro text-faint px-4 py-2">Company</th>
 <th className="table-header-micro text-faint px-4 py-2">Plan</th>
 <th className="table-header-micro text-faint px-4 py-2">Users</th>
 <th className="table-header-micro text-faint px-4 py-2">Jobs</th>
 <th className="table-header-micro text-faint px-4 py-2">Applications</th>
 <th className="table-header-micro text-faint px-4 py-2">Status</th>
                      </tr>
                    </thead>
 <tbody className="divide-y divide-border-subtle">
                      {data.tenants.slice(0, 10).map((tenant: any) => (
 <tr key={tenant.id} className="hover:bg-surface-subtle transition-colors duration-150">
 <td className="px-4 py-2.5 font-medium">{tenant.companyName}</td>
 <td className="px-4 py-2.5">
                            <StatusBadge tone="accent" label={tenant.plan} />
                          </td>
 <td className="px-4 py-2.5">{tenant.userCount}</td>
 <td className="px-4 py-2.5">{tenant.jobCount}</td>
 <td className="px-4 py-2.5">{tenant.applicationCount}</td>
 <td className="px-4 py-2.5">
                            <StatusBadge label={tenant.isActive ? "Active" : "Inactive"} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
            </div>
          </div>
        )

      case 'revenue-analysis':
        return (
 <div className="space-y-6">
 <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border-subtle rounded-lg border bg-card">
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Monthly Recurring Revenue</p>
 <p className="text-xl font-semibold text-success">
                  ${parseFloat(data.summary.monthlyRecurringRevenue).toLocaleString()}
                </p>
 <p className="text-meta text-muted-foreground">MRR</p>
              </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Annual Recurring Revenue</p>
 <p className="text-xl font-semibold text-primary">
                  ${parseFloat(data.summary.annualRecurringRevenue).toLocaleString()}
                </p>
 <p className="text-meta text-muted-foreground">ARR</p>
              </div>
            </div>

 <div className="rounded-lg border bg-card">
 <h3 className="section-header border-b px-4 py-2.5">Revenue Breakdown</h3>
 <div className="overflow-x-auto">
 <table className="w-full text-sm">
 <thead className="bg-surface-subtle">
 <tr className="text-left">
 <th className="table-header-micro text-faint px-4 py-2">Plan</th>
 <th className="table-header-micro text-faint px-4 py-2">Billing Cycle</th>
 <th className="table-header-micro text-faint px-4 py-2">Status</th>
 <th className="table-header-micro text-faint px-4 py-2">Count</th>
 <th className="table-header-micro text-faint px-4 py-2">Total Revenue</th>
 <th className="table-header-micro text-faint px-4 py-2">Avg Price</th>
                      </tr>
                    </thead>
 <tbody className="divide-y divide-border-subtle">
                      {data.breakdown.map((row: any, index: number) => (
 <tr key={index} className="hover:bg-surface-subtle transition-colors duration-150">
 <td className="px-4 py-2.5">
                            <StatusBadge tone="accent" label={row.plan} />
                          </td>
 <td className="px-4 py-2.5">{row.billingCycle}</td>
 <td className="px-4 py-2.5">
                            <StatusBadge label={row.status} />
                          </td>
 <td className="px-4 py-2.5">{row.count}</td>
 <td className="px-4 py-2.5 font-medium">
                            ${parseFloat(row.totalRevenue).toLocaleString()}
                          </td>
 <td className="px-4 py-2.5">
                            ${parseFloat(row.averagePrice).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
            </div>
          </div>
        )

      default:
        return (
 <Card className="rounded-lg">
 <CardHeader className="border-b px-4 py-2.5">
 <CardTitle className="section-header">Report Data</CardTitle>
            </CardHeader>
 <CardContent className="px-4 py-4">
 <pre className="text-xs bg-surface-subtle p-4 rounded-md overflow-auto max-h-96">
                {JSON.stringify(data, null, 2)}
              </pre>
            </CardContent>
          </Card>
        )
    }
  }

  return (
 <div className="space-y-6">
      {/* Header */}
      <div>
 <h1 className="page-title text-foreground">
          Advanced Reports
        </h1>
 <p className="text-meta text-muted-foreground">
          Generate comprehensive reports and export them in various formats
        </p>
      </div>

      {/* Report Selection */}
 <Card className="rounded-lg">
 <CardHeader className="border-b px-4 py-2.5 space-y-0.5">
 <CardTitle className="section-header flex items-center">
 <FileText className="h-4 w-4 mr-2 text-muted-foreground" />
            Generate Report
          </CardTitle>
 <CardDescription className="text-meta">
            Select a report type, configure parameters, and generate your report
          </CardDescription>
        </CardHeader>
 <CardContent className="space-y-4 px-4 py-4">
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="report-type">Report Type</Label>
              <Select value={selectedReport} onValueChange={setSelectedReport}>
                <SelectTrigger id="report-type">
                  <SelectValue placeholder="Select report type" />
                </SelectTrigger>
                <SelectContent>
                  {reportTypes.map((report) => (
                    <SelectItem key={report.id} value={report.id}>
 <div className="flex items-center space-x-2">
                        {getCategoryIcon(report.category)}
                        <span>{report.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Date Range (Optional)</Label>
 <div className="grid grid-cols-2 gap-2">
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  placeholder="From"
                />
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  placeholder="To"
                />
              </div>
            </div>
          </div>

          {selectedReportType && (
 <div className="p-4 bg-primary-soft border border-primary-soft-border rounded-md">
 <p className="text-sm font-medium mb-1">{selectedReportType.name}</p>
 <p className="text-sm text-muted-foreground">
                {selectedReportType.description}
              </p>
 <div className="flex items-center space-x-2 mt-2">
 <span className="text-meta text-muted-foreground">Export formats:</span>
                {selectedReportType.exportFormats.map((format) => (
 <Badge key={format} variant="outline" className="text-xs rounded-[5px]">
                    {format.toUpperCase()}
                  </Badge>
                ))}
              </div>
            </div>
          )}

 <div className="flex justify-end space-x-2">
            <Button
              variant="outline"
 className="h-8 text-[12.5px]"
              onClick={() => {
                setSelectedReport("")
                setDateFrom("")
                setDateTo("")
                setReportData(null)
              }}
            >
              Clear
            </Button>
            <Button
              onClick={handleGenerateReport}
              disabled={!selectedReport || generating}
 className="h-8 text-[12.5px]"
            >
              {generating ? (
                <>
 <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
 <Play className="h-4 w-4 mr-2" />
                  Generate Report
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Export Options */}
      {reportData && selectedReportType && (
 <Card className="rounded-lg">
 <CardHeader className="border-b px-4 py-2.5 space-y-0.5">
 <CardTitle className="section-header flex items-center">
 <CheckCircle2 className="h-4 w-4 mr-2 text-success" />
              Report Generated Successfully
            </CardTitle>
 <CardDescription className="text-meta">
              Generated at {format(new Date(reportData.generatedAt), "PPp")}
            </CardDescription>
          </CardHeader>
 <CardContent className="px-4 py-4">
 <div className="flex items-center space-x-2">
 <span className="text-sm font-medium">Export as:</span>
              {selectedReportType.exportFormats.map((format) => (
                <Button
                  key={format}
                  variant="outline"
                  size="sm"
 className="h-8 text-[12.5px]"
                  onClick={() => handleExport(format)}
                  disabled={exporting}
                >
 <Download className="h-4 w-4 mr-2" />
                  {format.toUpperCase()}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Report Preview */}
      {reportData && (
        <div>
 <h2 className="section-header mb-4">Report Preview</h2>
          {renderReportData()}
        </div>
      )}
    </div>
  )
}

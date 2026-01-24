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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Total Tenants</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">{data.summary.totalTenants}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Active Tenants</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-green-600">{data.summary.activeTenants}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Total Users</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">{data.summary.totalUsers}</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Tenants Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b">
                      <tr className="text-left">
                        <th className="p-2">Company</th>
                        <th className="p-2">Plan</th>
                        <th className="p-2">Users</th>
                        <th className="p-2">Jobs</th>
                        <th className="p-2">Applications</th>
                        <th className="p-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.tenants.slice(0, 10).map((tenant: any) => (
                        <tr key={tenant.id} className="border-b hover:bg-gray-50 dark:hover:bg-gray-800">
                          <td className="p-2">{tenant.companyName}</td>
                          <td className="p-2">
                            <Badge variant="outline">{tenant.plan}</Badge>
                          </td>
                          <td className="p-2">{tenant.userCount}</td>
                          <td className="p-2">{tenant.jobCount}</td>
                          <td className="p-2">{tenant.applicationCount}</td>
                          <td className="p-2">
                            <Badge variant={tenant.isActive ? "default" : "destructive"}>
                              {tenant.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )

      case 'revenue-analysis':
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Monthly Recurring Revenue</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-green-600">
                    ${parseFloat(data.summary.monthlyRecurringRevenue).toLocaleString()}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Annual Recurring Revenue</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-blue-600">
                    ${parseFloat(data.summary.annualRecurringRevenue).toLocaleString()}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Revenue Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b">
                      <tr className="text-left">
                        <th className="p-2">Plan</th>
                        <th className="p-2">Billing Cycle</th>
                        <th className="p-2">Status</th>
                        <th className="p-2">Count</th>
                        <th className="p-2">Total Revenue</th>
                        <th className="p-2">Avg Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.breakdown.map((row: any, index: number) => (
                        <tr key={index} className="border-b hover:bg-gray-50 dark:hover:bg-gray-800">
                          <td className="p-2">
                            <Badge variant="outline">{row.plan}</Badge>
                          </td>
                          <td className="p-2">{row.billingCycle}</td>
                          <td className="p-2">
                            <Badge>{row.status}</Badge>
                          </td>
                          <td className="p-2">{row.count}</td>
                          <td className="p-2 font-medium">
                            ${parseFloat(row.totalRevenue).toLocaleString()}
                          </td>
                          <td className="p-2">
                            ${parseFloat(row.averagePrice).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )

      default:
        return (
          <Card>
            <CardHeader>
              <CardTitle>Report Data</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-xs bg-gray-100 dark:bg-gray-900 p-4 rounded overflow-auto max-h-96">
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
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
          Advanced Reports
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Generate comprehensive reports and export them in various formats
        </p>
      </div>

      {/* Report Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <FileText className="h-5 w-5 mr-2" />
            Generate Report
          </CardTitle>
          <CardDescription>
            Select a report type, configure parameters, and generate your report
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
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
            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <p className="text-sm font-medium mb-1">{selectedReportType.name}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {selectedReportType.description}
              </p>
              <div className="flex items-center space-x-2 mt-2">
                <span className="text-xs text-gray-600">Export formats:</span>
                {selectedReportType.exportFormats.map((format) => (
                  <Badge key={format} variant="outline" className="text-xs">
                    {format.toUpperCase()}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end space-x-2">
            <Button
              variant="outline"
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
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <CheckCircle2 className="h-5 w-5 mr-2 text-green-600" />
              Report Generated Successfully
            </CardTitle>
            <CardDescription>
              Generated at {format(new Date(reportData.generatedAt), "PPp")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium">Export as:</span>
              {selectedReportType.exportFormats.map((format) => (
                <Button
                  key={format}
                  variant="outline"
                  size="sm"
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
          <h2 className="text-xl font-bold mb-4">Report Preview</h2>
          {renderReportData()}
        </div>
      )}
    </div>
  )
}

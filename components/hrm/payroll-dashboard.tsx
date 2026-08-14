'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Calendar,
  Play,
  Calculator
} from "lucide-react"
import { PayrollRun, PayrollRunStatus } from '@/types/payroll'

interface PayrollDashboardProps {
 className?: string
}

export function PayrollDashboard({ className }: PayrollDashboardProps) {
  const [payrollRuns, setPayrollRuns] = useState<PayrollRun[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchPayrollRuns()
  }, [])

  const fetchPayrollRuns = async () => {
    try {
      const response = await fetch('/api/hrm/payroll')
      const data = await response.json()
      if (data.success) {
        setPayrollRuns(data.data)
      } else {
        console.error('Failed to fetch payroll runs:', data.error)
        setPayrollRuns([])
      }
    } catch (error) {
      console.error('Error fetching payroll runs:', error)
      setPayrollRuns([])
    } finally {
      setLoading(false)
    }
  }

  const handleRunPayroll = async () => {
    try {
      const newPayrollRun = {
        payPeriodStart: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        payPeriodEnd: new Date().toISOString().split('T')[0],
        payDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        notes: 'Auto-generated payroll run'
      }

      const response = await fetch('/api/hrm/payroll', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newPayrollRun),
      })

      const data = await response.json()
      if (data.success) {
        await fetchPayrollRuns() // Refresh the list
      } else {
        console.error('Failed to create payroll run:', data.error)
      }
    } catch (error) {
      console.error('Error creating payroll run:', error)
    }
  }

  const statusLabel = (status: PayrollRunStatus) => {
    switch (status) {
      case 'completed':
        return 'Completed'
      case 'processing':
        return 'Processing'
      case 'failed':
        return 'Failed'
      default:
        return String(status).charAt(0).toUpperCase() + String(status).slice(1)
    }
  }

  const totalGrossPay = payrollRuns.reduce((sum, run) => sum + run.totalGrossPay, 0)
  const totalNetPay = payrollRuns.reduce((sum, run) => sum + run.totalNetPay, 0)
  const totalEmployees = payrollRuns.reduce((sum, run) => sum + run.employeeCount, 0)
  const completedRuns = payrollRuns.filter(run => run.status === 'completed').length
  // Deductions & taxes derived from gross − net (no separate tax total is fetched here)
  const totalDeductions = Math.max(0, totalGrossPay - totalNetPay)

  // TODO(design): blocking-issues queue and cost-by-department bars — no issue or
  // department-cost data is fetched in this component.
  // TODO(design): run status stepper (Attendance sync → … → Disburse) — runs only
  // expose a single status field, not per-step progress.

  if (loading) {
    return (
 <div className={`space-y-6 ${className ?? ''}`}>
 <Skeleton className="h-8 w-56" />
 <Skeleton className="h-24 w-full rounded-lg" />
 <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    )
  }

  return (
 <div className={className}>
 <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
 <h1 className="page-title">Payroll</h1>
 <p className="text-meta text-muted-foreground mt-0.5">Manage payroll runs and compensation</p>
        </div>
 <Button onClick={handleRunPayroll} size="sm" className="h-8 text-[12.5px]">
 <Play className="h-3.5 w-3.5 mr-1.5" />
          Run Payroll
        </Button>
      </div>

      {/* KPI strip */}
 <div className="rounded-lg border bg-card grid grid-cols-2 md:grid-cols-4 divide-x divide-border-subtle mb-6">
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Gross pay</p>
 <p className="text-xl font-semibold mt-1">${totalGrossPay.toLocaleString()}</p>
 <p className="text-meta text-muted-foreground">across {payrollRuns.length} runs</p>
        </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Net pay</p>
 <p className="text-xl font-semibold mt-1">${totalNetPay.toLocaleString()}</p>
 <p className="text-meta text-muted-foreground">after deductions</p>
        </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Deductions & taxes</p>
 <p className="text-xl font-semibold mt-1">${totalDeductions.toLocaleString()}</p>
 <p className="text-meta text-muted-foreground">gross − net</p>
        </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Employees paid</p>
 <p className="text-xl font-semibold mt-1">{totalEmployees}</p>
 <p className="text-meta text-muted-foreground">{completedRuns} completed runs</p>
        </div>
      </div>

 <Tabs defaultValue="recent" className="space-y-4">
        <TabsList>
          <TabsTrigger value="recent">Recent Payroll Runs</TabsTrigger>
          <TabsTrigger value="processing">Processing</TabsTrigger>
          <TabsTrigger value="scheduled">Scheduled</TabsTrigger>
        </TabsList>

 <TabsContent value="recent" className="space-y-4">
 <Card className="rounded-lg overflow-hidden">
 <div className="section-header border-b px-4 py-2.5">Recent payroll runs</div>
 <CardContent className="p-0">
              {payrollRuns.length === 0 ? (
 <div className="text-center py-10 px-4">
 <Calculator className="h-8 w-8 mx-auto mb-3 text-faint" />
 <p className="text-sm font-medium">No payroll runs yet</p>
 <p className="text-meta text-muted-foreground mt-1 mb-4">
                    Runs appear here once payroll has been processed for a pay period.
                  </p>
 <Button variant="outline" size="sm" className="h-8 text-[12.5px]" onClick={handleRunPayroll}>
 <Play className="h-3.5 w-3.5 mr-1.5" />
                    Run Payroll
                  </Button>
                </div>
              ) : (
 <table className="w-full text-sm">
 <thead className="bg-surface-subtle">
                    <tr>
 <th className="table-header-micro text-faint text-left px-4 py-2">Pay period</th>
 <th className="table-header-micro text-faint text-left px-4 py-2">Employees</th>
 <th className="table-header-micro text-faint text-left px-4 py-2">Pay date</th>
 <th className="table-header-micro text-faint text-right px-4 py-2">Net pay</th>
 <th className="table-header-micro text-faint text-left px-4 py-2">Status</th>
 <th className="table-header-micro text-faint text-right px-4 py-2"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
 <tbody className="divide-y divide-border-subtle">
                    {payrollRuns.map((run) => (
 <tr key={run.id} className="hover:bg-surface-subtle transition-colors duration-150">
 <td className="px-4 py-2.5 font-medium whitespace-nowrap">
                          {new Date(run.payPeriodStart).toLocaleDateString()} – {new Date(run.payPeriodEnd).toLocaleDateString()}
                        </td>
 <td className="px-4 py-2.5 text-muted-foreground">{run.employeeCount}</td>
 <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                          {new Date(run.payDate).toLocaleDateString()}
                        </td>
 <td className="px-4 py-2.5 text-right font-semibold font-mono tabular-nums">
                          ${run.totalNetPay.toLocaleString()}
                        </td>
 <td className="px-4 py-2.5">
                          <StatusBadge label={statusLabel(run.status)} />
                        </td>
 <td className="px-4 py-2.5 text-right">
 <Button variant="outline" size="sm" className="h-8 text-[12.5px]">
                            View Details
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

 <TabsContent value="processing" className="space-y-4">
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">Processing payroll runs</div>
            <CardContent>
 <div className="text-center py-8">
 <Calculator className="h-8 w-8 mx-auto mb-3 text-faint" />
 <p className="text-sm font-medium">No payroll runs currently processing</p>
 <p className="text-meta text-muted-foreground mt-1">
                  When a run is being calculated it shows up here with live status.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

 <TabsContent value="scheduled" className="space-y-4">
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">Scheduled payroll runs</div>
            <CardContent>
 <div className="text-center py-8">
 <Calendar className="h-8 w-8 mx-auto mb-3 text-faint" />
 <p className="text-sm font-medium">No scheduled payroll runs</p>
 <p className="text-meta text-muted-foreground mt-1 mb-4">
                  Schedule a run to process payroll automatically on pay day.
                </p>
 <Button variant="outline" size="sm" className="h-8 text-[12.5px]">
                  Schedule Payroll
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

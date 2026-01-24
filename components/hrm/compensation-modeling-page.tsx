"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Slider } from "@/components/ui/slider"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FeatureGate } from "@/components/subscription/feature-gate"
import { DollarSign, TrendingUp, Calculator, Users } from "lucide-react"
import { motion } from "framer-motion"
import { toast } from "sonner"

interface CompensationModel {
  id: string
  employeeId: string
  employeeName: string
  currentSalary: number
  proposedAdjustments: Array<{
    type: "merit_increase" | "promotion" | "market_adjustment" | "bonus"
    amount: number
    percentage?: number
    reason: string
    effectiveDate: string
  }>
  equityGrants: Array<{
    type: "stock_options" | "rsu" | "espp"
    shares: number
    strikePrice?: number
    vestingSchedule: string
    grantDate: string
  }>
  totalCompensation: number
}

interface MarketData {
  position: string
  location: string
  p25: number
  p50: number
  p75: number
  p90: number
}

export function CompensationModelingPage() {
  const [models, setModels] = useState<CompensationModel[]>([])
  const [marketData, setMarketData] = useState<MarketData[]>([])
  const [selectedEmployee, setSelectedEmployee] = useState<string>("")
  const [adjustmentType, setAdjustmentType] = useState<string>("merit_increase")
  const [adjustmentAmount, setAdjustmentAmount] = useState<number[]>([5])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadData = async () => {
      try {
        const [modelsRes, marketRes] = await Promise.all([
          fetch("/api/hrm/compensation-models"),
          fetch("/api/hrm/market-data"),
        ])

        if (modelsRes.ok) setModels(await modelsRes.json())
        if (marketRes.ok) setMarketData(await marketRes.json())
      } catch (error) {
        console.error("Failed to load compensation data:", error)
        toast.error("Failed to load data")
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const handleCreateModel = async () => {
    try {
      const response = await fetch("/api/hrm/compensation-models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: selectedEmployee,
          adjustmentType,
          adjustmentAmount: adjustmentAmount[0],
        }),
      })

      if (response.ok) {
        const newModel = await response.json()
        setModels((prev) => [...prev, newModel])
        toast.success("Compensation model created!")
      } else {
        toast.error("Failed to create model")
      }
    } catch (error) {
      toast.error("Error creating model")
    }
  }

  const calculateTotalCompensation = (model: CompensationModel) => {
    const adjustments = model.proposedAdjustments.reduce((sum, adj) => sum + adj.amount, 0)
    return model.currentSalary + adjustments
  }

  const getAdjustmentColor = (type: string) => {
    switch (type) {
      case "merit_increase":
        return "bg-green-100 text-green-800"
      case "promotion":
        return "bg-blue-100 text-blue-800"
      case "market_adjustment":
        return "bg-purple-100 text-purple-800"
      case "bonus":
        return "bg-orange-100 text-orange-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-48 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <FeatureGate feature="compensation_modeling">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Compensation Modeling</h1>
            <p className="text-gray-600 dark:text-gray-400">Model salary adjustments, bonuses, and equity grants</p>
          </div>
          <Button onClick={handleCreateModel}>
            <Calculator className="h-4 w-4 mr-2" />
            Create Model
          </Button>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Total Models",
              value: models.length,
              icon: Calculator,
              color: "text-blue-600",
            },
            {
              title: "Avg. Increase",
              value: "7.2%",
              icon: TrendingUp,
              color: "text-green-600",
            },
            {
              title: "Total Budget Impact",
              value: `$${models.reduce((sum, m) => sum + (calculateTotalCompensation(m) - m.currentSalary), 0).toLocaleString()}`,
              icon: DollarSign,
              color: "text-purple-600",
            },
            {
              title: "Employees Affected",
              value: new Set(models.map((m) => m.employeeId)).size,
              icon: Users,
              color: "text-orange-600",
            },
          ].map((stat, index) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="hover:shadow-lg transition-shadow">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stat.value}</div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <Tabs defaultValue="models" className="space-y-6">
          <TabsList>
            <TabsTrigger value="models">Compensation Models</TabsTrigger>
            <TabsTrigger value="market">Market Data</TabsTrigger>
            <TabsTrigger value="simulator">Scenario Simulator</TabsTrigger>
          </TabsList>

          <TabsContent value="models" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Active Compensation Models</CardTitle>
                <CardDescription>Current salary adjustment proposals and equity grants</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {models.map((model, index) => (
                    <motion.div
                      key={model.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="border rounded-lg p-4 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold">{model.employeeName}</h3>
                          <p className="text-sm text-gray-600">Current: ${model.currentSalary.toLocaleString()}</p>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-green-600">
                            ${calculateTotalCompensation(model).toLocaleString()}
                          </div>
                          <div className="text-sm text-gray-600">
                            +${(calculateTotalCompensation(model) - model.currentSalary).toLocaleString()}
                          </div>
                        </div>
                      </div>

                      {/* Salary Adjustments */}
                      <div className="space-y-2">
                        <h4 className="text-sm font-medium">Proposed Adjustments:</h4>
                        {model.proposedAdjustments.map((adjustment, adjIndex) => (
                          <div key={adjIndex} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                            <div className="flex items-center gap-2">
                              <Badge className={getAdjustmentColor(adjustment.type)}>
                                {adjustment.type.replace("_", " ")}
                              </Badge>
                              <span className="text-sm">{adjustment.reason}</span>
                            </div>
                            <div className="text-sm font-medium">
                              ${adjustment.amount.toLocaleString()}
                              {adjustment.percentage && ` (${adjustment.percentage}%)`}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Equity Grants */}
                      {model.equityGrants.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-sm font-medium">Equity Grants:</h4>
                          {model.equityGrants.map((grant, grantIndex) => (
                            <div key={grantIndex} className="flex items-center justify-between p-2 bg-blue-50 rounded">
                              <div className="flex items-center gap-2">
                                <Badge variant="outline">{grant.type.toUpperCase()}</Badge>
                                <span className="text-sm">{grant.vestingSchedule}</span>
                              </div>
                              <div className="text-sm font-medium">
                                {grant.shares.toLocaleString()} shares
                                {grant.strikePrice && ` @ $${grant.strikePrice}`}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  ))}

                  {models.length === 0 && (
                    <div className="text-center py-8">
                      <Calculator className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No compensation models</h3>
                      <p className="text-gray-600 dark:text-gray-400">
                        Create your first compensation model to get started
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="market" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Market Compensation Data</CardTitle>
                <CardDescription>Industry benchmarks for salary ranges by position and location</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {marketData.map((data, index) => (
                    <div key={index} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <h3 className="font-semibold">{data.position}</h3>
                          <p className="text-sm text-gray-600">{data.location}</p>
                        </div>
                        <Badge variant="outline">Market Data</Badge>
                      </div>

                      <div className="grid grid-cols-4 gap-4 text-center">
                        <div>
                          <div className="text-xs text-gray-500">25th Percentile</div>
                          <div className="font-medium">${data.p25.toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500">50th Percentile</div>
                          <div className="font-medium">${data.p50.toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500">75th Percentile</div>
                          <div className="font-medium">${data.p75.toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500">90th Percentile</div>
                          <div className="font-medium">${data.p90.toLocaleString()}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="simulator" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Compensation Scenario Simulator</CardTitle>
                <CardDescription>Model different compensation scenarios and their budget impact</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Employee</label>
                      <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select employee" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="emp-1">Mike Johnson</SelectItem>
                          <SelectItem value="emp-2">Lisa Chen</SelectItem>
                          <SelectItem value="emp-3">David Wilson</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm font-medium">Adjustment Type</label>
                      <Select value={adjustmentType} onValueChange={setAdjustmentType}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="merit_increase">Merit Increase</SelectItem>
                          <SelectItem value="promotion">Promotion</SelectItem>
                          <SelectItem value="market_adjustment">Market Adjustment</SelectItem>
                          <SelectItem value="bonus">Bonus</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm font-medium">Adjustment Amount: {adjustmentAmount[0]}%</label>
                      <Slider
                        value={adjustmentAmount}
                        onValueChange={setAdjustmentAmount}
                        max={25}
                        min={0}
                        step={0.5}
                        className="mt-2"
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-lg">Impact Preview</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <div className="flex justify-between">
                          <span>Current Salary:</span>
                          <span className="font-medium">$150,000</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Adjustment ({adjustmentAmount[0]}%):</span>
                          <span className="font-medium text-green-600">
                            +${((150000 * adjustmentAmount[0]) / 100).toLocaleString()}
                          </span>
                        </div>
                        <div className="border-t pt-2 flex justify-between font-semibold">
                          <span>New Salary:</span>
                          <span>${(150000 * (1 + adjustmentAmount[0] / 100)).toLocaleString()}</span>
                        </div>
                      </CardContent>
                    </Card>

                    <Button className="w-full" onClick={handleCreateModel}>
                      Create Compensation Model
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </FeatureGate>
  )
}

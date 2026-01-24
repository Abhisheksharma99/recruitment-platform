"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertCircle,
  CheckCircle2,
  XCircle,
  Building2,
  Users,
  Play,
  Loader2,
  AlertTriangle
} from "lucide-react"
import { toast } from "sonner"

interface BulkOperationsPanelProps {
  targetType: "tenants" | "users"
  items: Array<{
    id: string
    name: string
    email?: string
    companyName?: string
    plan?: string
    role?: string
    isActive: boolean
  }>
  onOperationComplete?: () => void
}

interface OperationResult {
  id: string
  success: boolean
  result?: any
  error?: string
}

export function BulkOperationsPanel({ targetType, items, onOperationComplete }: BulkOperationsPanelProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [operation, setOperation] = useState("")
  const [operationData, setOperationData] = useState<any>({})
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [executing, setExecuting] = useState(false)
  const [results, setResults] = useState<OperationResult[]>([])
  const [showResultsDialog, setShowResultsDialog] = useState(false)

  const tenantOperations = [
    { value: "suspend", label: "Suspend Tenants", dangerous: true },
    { value: "activate", label: "Activate Tenants", dangerous: false },
    { value: "changePlan", label: "Change Subscription Plan", dangerous: false },
    { value: "delete", label: "Delete Tenants (Soft)", dangerous: true }
  ]

  const userOperations = [
    { value: "activate", label: "Activate Users", dangerous: false },
    { value: "deactivate", label: "Deactivate Users", dangerous: true },
    { value: "changeRole", label: "Change User Role", dangerous: false },
    { value: "delete", label: "Delete Users (Soft)", dangerous: true }
  ]

  const operations = targetType === "tenants" ? tenantOperations : userOperations

  const handleSelectAll = () => {
    if (selectedIds.length === items.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(items.map(item => item.id))
    }
  }

  const handleToggleItem = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(itemId => itemId !== id) : [...prev, id]
    )
  }

  const validateOperation = () => {
    if (selectedIds.length === 0) {
      toast.error("Please select at least one item")
      return false
    }

    if (!operation) {
      toast.error("Please select an operation")
      return false
    }

    if (operation === "changePlan" && !operationData.plan) {
      toast.error("Please select a plan")
      return false
    }

    if (operation === "changeRole" && !operationData.role) {
      toast.error("Please select a role")
      return false
    }

    return true
  }

  const handleExecute = async () => {
    if (!validateOperation()) return

    setShowConfirmDialog(false)
    setExecuting(true)
    setResults([])

    try {
      const response = await fetch("/api/super-admin/bulk", {
        credentials: 'include',
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation,
          targetType,
          targetIds: selectedIds,
          data: operationData
        })
      })

      const data = await response.json()

      if (response.ok) {
        setResults(data.results)
        setShowResultsDialog(true)

        toast.success(
          `Bulk operation completed: ${data.successCount} succeeded, ${data.failureCount} failed`
        )

        // Clear selections
        setSelectedIds([])
        setOperation("")
        setOperationData({})

        // Callback to refresh parent data
        if (onOperationComplete) {
          onOperationComplete()
        }
      } else {
        toast.error(data.error || "Failed to execute bulk operation")
      }
    } catch (error) {
      console.error("Bulk operation error:", error)
      toast.error("Failed to execute bulk operation")
    } finally {
      setExecuting(false)
    }
  }

  const getOperationDescription = () => {
    const op = operations.find(o => o.value === operation)
    if (!op) return ""

    let description = `${op.label} for ${selectedIds.length} ${targetType}`

    if (operation === "changePlan" && operationData.plan) {
      description += ` to ${operationData.plan} plan`
    } else if (operation === "changeRole" && operationData.role) {
      description += ` to ${operationData.role} role`
    }

    return description
  }

  const isDangerousOperation = () => {
    const op = operations.find(o => o.value === operation)
    return op?.dangerous || false
  }

  return (
    <div className="space-y-6">
      {/* Operation Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            {targetType === "tenants" ? (
              <Building2 className="h-5 w-5 mr-2" />
            ) : (
              <Users className="h-5 w-5 mr-2" />
            )}
            Bulk Operations - {targetType === "tenants" ? "Tenants" : "Users"}
          </CardTitle>
          <CardDescription>
            Select items and choose an operation to perform on multiple {targetType} at once
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Selection Summary */}
          <div className="flex items-center justify-between p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div className="flex items-center space-x-2">
              <Checkbox
                checked={selectedIds.length === items.length && items.length > 0}
                onCheckedChange={handleSelectAll}
              />
              <Label className="font-medium">
                {selectedIds.length} of {items.length} selected
              </Label>
            </div>
            {selectedIds.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedIds([])}
              >
                Clear Selection
              </Button>
            )}
          </div>

          {/* Operation Configuration */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="operation">Operation</Label>
              <Select value={operation} onValueChange={setOperation}>
                <SelectTrigger id="operation">
                  <SelectValue placeholder="Select operation" />
                </SelectTrigger>
                <SelectContent>
                  {operations.map((op) => (
                    <SelectItem key={op.value} value={op.value}>
                      {op.label}
                      {op.dangerous && (
                        <AlertTriangle className="h-3 w-3 ml-2 inline text-red-600" />
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Additional Data Fields */}
            {operation === "changePlan" && (
              <div>
                <Label htmlFor="plan">New Plan</Label>
                <Select
                  value={operationData.plan || ""}
                  onValueChange={(value) => setOperationData({ ...operationData, plan: value })}
                >
                  <SelectTrigger id="plan">
                    <SelectValue placeholder="Select plan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Free</SelectItem>
                    <SelectItem value="starter">Starter</SelectItem>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {operation === "changeRole" && (
              <div>
                <Label htmlFor="role">New Role</Label>
                <Select
                  value={operationData.role || ""}
                  onValueChange={(value) => setOperationData({ ...operationData, role: value })}
                >
                  <SelectTrigger id="role">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="recruiter">Recruiter</SelectItem>
                    <SelectItem value="candidate">Candidate</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Warning for Dangerous Operations */}
          {isDangerousOperation() && selectedIds.length > 0 && (
            <div className="flex items-start space-x-2 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-red-800 dark:text-red-200">
                <p className="font-medium">Warning: Dangerous Operation</p>
                <p>
                  This operation will affect {selectedIds.length} {targetType} and cannot be easily
                  undone. Please review your selection carefully.
                </p>
              </div>
            </div>
          )}

          {/* Execute Button */}
          <div className="flex justify-end">
            <Button
              onClick={() => {
                if (validateOperation()) {
                  setShowConfirmDialog(true)
                }
              }}
              disabled={selectedIds.length === 0 || !operation || executing}
              variant={isDangerousOperation() ? "destructive" : "default"}
            >
              {executing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Executing...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Execute Bulk Operation
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Items List with Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select {targetType === "tenants" ? "Tenants" : "Users"}</CardTitle>
          <CardDescription>
            Check the items you want to include in the bulk operation
          </CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No {targetType} available
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between p-3 border rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${
                    selectedIds.includes(item.id)
                      ? "border-primary bg-primary/5"
                      : "border-gray-200 dark:border-gray-700"
                  }`}
                  onClick={() => handleToggleItem(item.id)}
                >
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      checked={selectedIds.includes(item.id)}
                      onCheckedChange={() => handleToggleItem(item.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <div>
                      <p className="font-medium">
                        {targetType === "tenants" ? item.companyName : item.name}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {item.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {item.plan && (
                      <Badge variant="outline">{item.plan}</Badge>
                    )}
                    {item.role && (
                      <Badge variant="outline">{item.role}</Badge>
                    )}
                    <Badge variant={item.isActive ? "default" : "destructive"}>
                      {item.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center">
              {isDangerousOperation() ? (
                <AlertTriangle className="h-5 w-5 mr-2 text-red-600" />
              ) : (
                <AlertCircle className="h-5 w-5 mr-2 text-blue-600" />
              )}
              Confirm Bulk Operation
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to perform this operation?
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <p className="font-medium text-sm mb-2">Operation Details:</p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                {getOperationDescription()}
              </p>
            </div>

            {isDangerousOperation() && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                <p className="text-sm text-red-800 dark:text-red-200">
                  <strong>Warning:</strong> This operation may have significant impact. Please
                  ensure you have selected the correct items.
                </p>
              </div>
            )}

            <div>
              <p className="text-sm font-medium mb-2">Selected Items ({selectedIds.length}):</p>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {items
                  .filter(item => selectedIds.includes(item.id))
                  .map(item => (
                    <div key={item.id} className="text-sm text-gray-700 dark:text-gray-300">
                      • {targetType === "tenants" ? item.companyName : item.name} ({item.email})
                    </div>
                  ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>
              Cancel
            </Button>
            <Button
              variant={isDangerousOperation() ? "destructive" : "default"}
              onClick={handleExecute}
              disabled={executing}
            >
              {executing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Executing...
                </>
              ) : (
                "Confirm & Execute"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Results Dialog */}
      <Dialog open={showResultsDialog} onOpenChange={setShowResultsDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <CheckCircle2 className="h-5 w-5 mr-2 text-green-600" />
              Bulk Operation Results
            </DialogTitle>
            <DialogDescription>
              Operation completed. Review the results below.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Summary */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <p className="text-sm font-medium text-green-800 dark:text-green-200">
                  Successful
                </p>
                <p className="text-2xl font-bold text-green-600">
                  {results.filter(r => r.success).length}
                </p>
              </div>
              <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <p className="text-sm font-medium text-red-800 dark:text-red-200">
                  Failed
                </p>
                <p className="text-2xl font-bold text-red-600">
                  {results.filter(r => !r.success).length}
                </p>
              </div>
            </div>

            {/* Detailed Results */}
            <div className="max-h-96 overflow-y-auto space-y-2">
              {results.map((result, index) => {
                const item = items.find(i => i.id === result.id)
                return (
                  <div
                    key={index}
                    className={`flex items-start space-x-3 p-3 border rounded-lg ${
                      result.success
                        ? "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-900/10"
                        : "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-900/10"
                    }`}
                  >
                    {result.success ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">
                        {targetType === "tenants" ? item?.companyName : item?.name}
                      </p>
                      <p className="text-xs text-gray-600 dark:text-gray-400">
                        {item?.email}
                      </p>
                      {result.error && (
                        <p className="text-xs text-red-600 mt-1">
                          Error: {result.error}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <DialogFooter>
            <Button onClick={() => setShowResultsDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

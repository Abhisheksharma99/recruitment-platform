'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Zap,
  Plus,
  Settings,
  Play,
  Pause,
  Edit,
  Trash2,
  Eye,
  Calendar,
  Clock,
  Target,
  Activity,
  BarChart3,
  Users,
  Mail,
  Phone,
  MessageSquare,
  CheckCircle,
  AlertCircle,
  Workflow,
  Filter,
  Bot,
  RefreshCw
} from 'lucide-react'
import { toast } from 'sonner'

interface AutomationRule {
  id: string
  name: string
  description: string
  triggerConditions: {
    type: 'lead_created' | 'status_changed' | 'score_threshold' | 'time_based' | 'activity_trigger'
    conditions: any
  }
  actions: {
    type: 'send_email' | 'assign_user' | 'update_status' | 'create_task' | 'send_slack' | 'score_lead'
    parameters: any
  }[]
  filters: {
    industries?: string[]
    companySizes?: string[]
    qualityScoreMin?: number
    priorities?: string[]
  }
  status: 'active' | 'inactive' | 'draft'
  priority: number
  totalExecutions: number
  successfulExecutions: number
  lastExecutedAt?: string
  createdAt: string
  createdBy: string
}

interface AutomationLog {
  id: string
  ruleId: string
  ruleName: string
  leadId: string
  leadName: string
  triggerType: string
  actionsTaken: string[]
  status: 'success' | 'failed' | 'partial'
  errorMessage?: string
  executedAt: string
  processingTime: number
}

interface WorkflowTemplate {
  id: string
  name: string
  description: string
  category: 'lead_nurturing' | 'qualification' | 'outreach' | 'follow_up'
  steps: {
    stepNumber: number
    name: string
    type: string
    delay?: number
    conditions?: any
    actions: any[]
  }[]
  isActive: boolean
}

export default function LeadAutomation() {
  const [automationRules, setAutomationRules] = useState<AutomationRule[]>([])
  const [automationLogs, setAutomationLogs] = useState<AutomationLog[]>([])
  const [workflowTemplates, setWorkflowTemplates] = useState<WorkflowTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('rules')

  // Dialog states
  const [isNewRuleOpen, setIsNewRuleOpen] = useState(false)
  const [isEditRuleOpen, setIsEditRuleOpen] = useState(false)
  const [selectedRule, setSelectedRule] = useState<AutomationRule | null>(null)

  // Form state
  const [newRule, setNewRule] = useState({
    name: '',
    description: '',
    triggerType: 'lead_created' as const,
    triggerConditions: {},
    actions: [],
    filters: {},
    priority: 100
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      await Promise.all([
        fetchAutomationRules(),
        fetchAutomationLogs(),
        fetchWorkflowTemplates()
      ])
    } catch (error) {
      console.error('Error fetching data:', error)
      toast.error('Failed to load automation data')
    } finally {
      setLoading(false)
    }
  }

  const fetchAutomationRules = async () => {
    // Mock data - replace with actual API call
    setAutomationRules([
      {
        id: '1',
        name: 'High Quality Lead Alert',
        description: 'Notify team when a lead scores above 80%',
        triggerConditions: {
          type: 'score_threshold',
          conditions: { qualityScore: 80 }
        },
        actions: [
          {
            type: 'send_email',
            parameters: {
              to: 'team@company.com',
              subject: 'High Quality Lead Alert',
              template: 'high_quality_lead'
            }
          },
          {
            type: 'assign_user',
            parameters: { userId: 'senior_recruiter_1' }
          }
        ],
        filters: {
          priorities: ['high', 'urgent']
        },
        status: 'active',
        priority: 90,
        totalExecutions: 156,
        successfulExecutions: 152,
        lastExecutedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        createdBy: 'admin'
      },
      {
        id: '2',
        name: 'New Lead Welcome Sequence',
        description: 'Automatically send welcome email to new leads',
        triggerConditions: {
          type: 'lead_created',
          conditions: {}
        },
        actions: [
          {
            type: 'send_email',
            parameters: {
              template: 'welcome_sequence',
              delay: 0
            }
          },
          {
            type: 'create_task',
            parameters: {
              title: 'Follow up with new lead',
              dueDate: '+3 days',
              assignee: 'auto'
            }
          }
        ],
        filters: {
          industries: ['Technology', 'Healthcare']
        },
        status: 'active',
        priority: 100,
        totalExecutions: 342,
        successfulExecutions: 338,
        lastExecutedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
        createdBy: 'admin'
      },
      {
        id: '3',
        name: 'Stale Lead Re-engagement',
        description: 'Re-engage leads that have been inactive for 30 days',
        triggerConditions: {
          type: 'time_based',
          conditions: { inactiveDays: 30 }
        },
        actions: [
          {
            type: 'send_email',
            parameters: {
              template: 'reengagement',
              personalized: true
            }
          },
          {
            type: 'update_status',
            parameters: { status: 'nurturing' }
          }
        ],
        filters: {
          qualityScoreMin: 50
        },
        status: 'active',
        priority: 80,
        totalExecutions: 89,
        successfulExecutions: 76,
        lastExecutedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
        createdBy: 'admin'
      }
    ])
  }

  const fetchAutomationLogs = async () => {
    // Mock data - replace with actual API call
    setAutomationLogs([
      {
        id: '1',
        ruleId: '1',
        ruleName: 'High Quality Lead Alert',
        leadId: 'lead_1',
        leadName: 'TechCorp Solutions',
        triggerType: 'score_threshold',
        actionsTaken: ['send_email', 'assign_user'],
        status: 'success',
        executedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        processingTime: 1200
      },
      {
        id: '2',
        ruleId: '2',
        ruleName: 'New Lead Welcome Sequence',
        leadId: 'lead_2',
        leadName: 'HealthTech Inc',
        triggerType: 'lead_created',
        actionsTaken: ['send_email', 'create_task'],
        status: 'success',
        executedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        processingTime: 800
      },
      {
        id: '3',
        ruleId: '3',
        ruleName: 'Stale Lead Re-engagement',
        leadId: 'lead_3',
        leadName: 'Finance Solutions Ltd',
        triggerType: 'time_based',
        actionsTaken: ['send_email'],
        status: 'failed',
        errorMessage: 'Email delivery failed',
        executedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        processingTime: 500
      }
    ])
  }

  const fetchWorkflowTemplates = async () => {
    // Mock data - replace with actual API call
    setWorkflowTemplates([
      {
        id: '1',
        name: 'Lead Qualification Workflow',
        description: 'Automated lead qualification and scoring process',
        category: 'qualification',
        steps: [
          {
            stepNumber: 1,
            name: 'Initial Scoring',
            type: 'score_lead',
            actions: [{ type: 'ai_scoring', parameters: { comprehensive: true } }]
          },
          {
            stepNumber: 2,
            name: 'Quality Check',
            type: 'condition',
            conditions: { qualityScore: { gte: 70 } },
            actions: [{ type: 'update_status', parameters: { status: 'qualified' } }]
          },
          {
            stepNumber: 3,
            name: 'Assign to Recruiter',
            type: 'assignment',
            actions: [{ type: 'assign_user', parameters: { role: 'recruiter' } }]
          }
        ],
        isActive: true
      },
      {
        id: '2',
        name: 'Lead Nurturing Sequence',
        description: '7-day lead nurturing email sequence',
        category: 'lead_nurturing',
        steps: [
          {
            stepNumber: 1,
            name: 'Welcome Email',
            type: 'email',
            delay: 0,
            actions: [{ type: 'send_email', parameters: { template: 'welcome' } }]
          },
          {
            stepNumber: 2,
            name: 'Value Proposition',
            type: 'email',
            delay: 3,
            actions: [{ type: 'send_email', parameters: { template: 'value_prop' } }]
          },
          {
            stepNumber: 3,
            name: 'Case Study',
            type: 'email',
            delay: 7,
            actions: [{ type: 'send_email', parameters: { template: 'case_study' } }]
          }
        ],
        isActive: true
      }
    ])
  }

  const handleCreateRule = async () => {
    try {
      if (!newRule.name || !newRule.description) {
        toast.error('Rule name and description are required')
        return
      }

      const rule: AutomationRule = {
        id: Date.now().toString(),
        name: newRule.name,
        description: newRule.description,
        triggerConditions: {
          type: newRule.triggerType,
          conditions: newRule.triggerConditions
        },
        actions: newRule.actions,
        filters: newRule.filters,
        status: 'draft',
        priority: newRule.priority,
        totalExecutions: 0,
        successfulExecutions: 0,
        createdAt: new Date().toISOString(),
        createdBy: 'current_user'
      }

      setAutomationRules(prev => [rule, ...prev])
      setIsNewRuleOpen(false)
      resetForm()
      toast.success('Automation rule created successfully!')
    } catch (error) {
      console.error('Error creating rule:', error)
      toast.error('Failed to create automation rule')
    }
  }

  const handleToggleRule = async (ruleId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active'
    setAutomationRules(prev => prev.map(rule =>
      rule.id === ruleId ? { ...rule, status: newStatus as any } : rule
    ))
    toast.success(`Rule ${newStatus === 'active' ? 'activated' : 'deactivated'}`)
  }

  const handleDeleteRule = async (ruleId: string) => {
    setAutomationRules(prev => prev.filter(rule => rule.id !== ruleId))
    toast.success('Rule deleted successfully')
  }

  const resetForm = () => {
    setNewRule({
      name: '',
      description: '',
      triggerType: 'lead_created',
      triggerConditions: {},
      actions: [],
      filters: {},
      priority: 100
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800'
      case 'inactive': return 'bg-gray-100 text-gray-800'
      case 'draft': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getLogStatusColor = (status: string) => {
    switch (status) {
      case 'success': return 'bg-green-100 text-green-800'
      case 'failed': return 'bg-red-100 text-red-800'
      case 'partial': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getTriggerIcon = (type: string) => {
    switch (type) {
      case 'lead_created': return <Plus className="h-4 w-4" />
      case 'status_changed': return <RefreshCw className="h-4 w-4" />
      case 'score_threshold': return <Target className="h-4 w-4" />
      case 'time_based': return <Clock className="h-4 w-4" />
      case 'activity_trigger': return <Activity className="h-4 w-4" />
      default: return <Zap className="h-4 w-4" />
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Lead Automation</h1>
          <p className="text-muted-foreground">Create and manage automated workflows for your lead generation process</p>
        </div>
        <Dialog open={isNewRuleOpen} onOpenChange={setIsNewRuleOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Rule
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Automation Rule</DialogTitle>
              <DialogDescription>Set up automated actions for your leads</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Rule Name</Label>
                  <Input
                    value={newRule.name}
                    onChange={(e) => setNewRule(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Enter rule name"
                  />
                </div>
                <div>
                  <Label>Priority (1-100)</Label>
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={newRule.priority}
                    onChange={(e) => setNewRule(prev => ({ ...prev, priority: parseInt(e.target.value) }))}
                  />
                </div>
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  value={newRule.description}
                  onChange={(e) => setNewRule(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe what this rule does..."
                  rows={3}
                />
              </div>
              <div>
                <Label>Trigger Type</Label>
                <Select value={newRule.triggerType} onValueChange={(value: any) => setNewRule(prev => ({ ...prev, triggerType: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lead_created">When Lead is Created</SelectItem>
                    <SelectItem value="status_changed">When Status Changes</SelectItem>
                    <SelectItem value="score_threshold">When Score Threshold is Met</SelectItem>
                    <SelectItem value="time_based">Time-based Trigger</SelectItem>
                    <SelectItem value="activity_trigger">Activity Trigger</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Trigger-specific conditions would go here */}
              {newRule.triggerType === 'score_threshold' && (
                <div>
                  <Label>Minimum Quality Score</Label>
                  <Input
                    type="number"
                    placeholder="e.g., 80"
                    onChange={(e) => setNewRule(prev => ({
                      ...prev,
                      triggerConditions: { qualityScore: parseInt(e.target.value) }
                    }))}
                  />
                </div>
              )}

              <div>
                <Label>Actions (Select what happens when triggered)</Label>
                <div className="space-y-2 mt-2">
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="send-email" />
                    <Label htmlFor="send-email">Send Email Notification</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="assign-user" />
                    <Label htmlFor="assign-user">Assign to User</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="update-status" />
                    <Label htmlFor="update-status">Update Lead Status</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="create-task" />
                    <Label htmlFor="create-task">Create Task</Label>
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsNewRuleOpen(false); resetForm(); }}>
                Cancel
              </Button>
              <Button onClick={handleCreateRule}>Create Rule</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Rules</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{automationRules.filter(r => r.status === 'active').length}</div>
            <p className="text-xs text-muted-foreground">Running automations</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Executions</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{automationRules.reduce((sum, r) => sum + r.totalExecutions, 0)}</div>
            <p className="text-xs text-muted-foreground">All time executions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {automationRules.length > 0
                ? ((automationRules.reduce((sum, r) => sum + r.successfulExecutions, 0) /
                   automationRules.reduce((sum, r) => sum + r.totalExecutions, 1)) * 100).toFixed(1)
                : 0}%
            </div>
            <p className="text-xs text-muted-foreground">Successful executions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{automationLogs.filter(l =>
              new Date(l.executedAt) > new Date(Date.now() - 24 * 60 * 60 * 1000)
            ).length}</div>
            <p className="text-xs text-muted-foreground">Executions today</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="rules">Automation Rules</TabsTrigger>
          <TabsTrigger value="workflows">Workflow Templates</TabsTrigger>
          <TabsTrigger value="logs">Execution Logs</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="rules" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Automation Rules ({automationRules.length})</CardTitle>
              <CardDescription>Manage your automated lead processing rules</CardDescription>
            </CardHeader>
            <CardContent>
              {automationRules.length === 0 ? (
                <div className="text-center py-12">
                  <Bot className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-lg font-medium">No automation rules yet</p>
                  <p className="text-muted-foreground mb-4">Create your first automation rule to get started</p>
                  <Button onClick={() => setIsNewRuleOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create First Rule
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Rule</TableHead>
                      <TableHead>Trigger</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Performance</TableHead>
                      <TableHead>Last Executed</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {automationRules.map((rule) => (
                      <TableRow key={rule.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{rule.name}</div>
                            <div className="text-sm text-muted-foreground">{rule.description}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getTriggerIcon(rule.triggerConditions.type)}
                            <span className="capitalize">{rule.triggerConditions.type.replace('_', ' ')}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={getStatusColor(rule.status)}>
                            {rule.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="text-sm">{rule.totalExecutions} executions</div>
                            <div className="text-sm text-green-600">
                              {rule.totalExecutions > 0
                                ? ((rule.successfulExecutions / rule.totalExecutions) * 100).toFixed(1)
                                : 0}% success
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {rule.lastExecutedAt
                              ? new Date(rule.lastExecutedAt).toLocaleString()
                              : 'Never'
                            }
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleRule(rule.id, rule.status)}
                            >
                              {rule.status === 'active' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                            </Button>
                            <Button variant="ghost" size="sm">
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm">
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteRule(rule.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="workflows" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Workflow Templates</CardTitle>
              <CardDescription>Pre-built automation workflows for common scenarios</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {workflowTemplates.map((template) => (
                  <Card key={template.id} className="cursor-pointer hover:shadow-md transition-shadow">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-medium">{template.name}</h4>
                          <p className="text-sm text-muted-foreground capitalize">{template.category.replace('_', ' ')}</p>
                        </div>
                        <Badge variant={template.isActive ? 'default' : 'secondary'}>
                          {template.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        <p className="text-sm">{template.description}</p>
                        <div>
                          <p className="text-xs text-muted-foreground mb-2">{template.steps.length} steps:</p>
                          <div className="space-y-1">
                            {template.steps.slice(0, 3).map((step) => (
                              <div key={step.stepNumber} className="text-xs flex items-center gap-2">
                                <span className="w-4 h-4 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs">
                                  {step.stepNumber}
                                </span>
                                <span>{step.name}</span>
                              </div>
                            ))}
                            {template.steps.length > 3 && (
                              <div className="text-xs text-muted-foreground">
                                +{template.steps.length - 3} more steps
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-between items-center pt-2">
                          <Button variant="outline" size="sm">
                            Use Template
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Eye className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Execution Logs</CardTitle>
              <CardDescription>Track automation rule executions and results</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rule</TableHead>
                    <TableHead>Lead</TableHead>
                    <TableHead>Trigger</TableHead>
                    <TableHead>Actions</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Executed At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {automationLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        <div className="font-medium">{log.ruleName}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{log.leadName}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getTriggerIcon(log.triggerType)}
                          <span className="capitalize">{log.triggerType.replace('_', ' ')}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {log.actionsTaken.join(', ')}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getLogStatusColor(log.status)}>
                          {log.status}
                        </Badge>
                        {log.errorMessage && (
                          <div className="text-xs text-red-600 mt-1">{log.errorMessage}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{new Date(log.executedAt).toLocaleString()}</div>
                        <div className="text-xs text-muted-foreground">{log.processingTime}ms</div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Rule Performance</CardTitle>
                <CardDescription>Execution success rates by rule</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {automationRules.map((rule) => (
                    <div key={rule.id} className="flex justify-between items-center p-3 border rounded">
                      <div>
                        <h4 className="font-medium">{rule.name}</h4>
                        <p className="text-sm text-muted-foreground">{rule.totalExecutions} executions</p>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium">
                          {rule.totalExecutions > 0
                            ? ((rule.successfulExecutions / rule.totalExecutions) * 100).toFixed(1)
                            : 0}%
                        </div>
                        <div className="text-xs text-muted-foreground">Success rate</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Trigger Types</CardTitle>
                <CardDescription>Most common automation triggers</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between items-center p-3 border rounded">
                    <div>
                      <h4 className="font-medium">Lead Created</h4>
                      <p className="text-sm text-muted-foreground">New lead triggers</p>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium">45%</div>
                      <div className="text-xs text-muted-foreground">of executions</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-center p-3 border rounded">
                    <div>
                      <h4 className="font-medium">Score Threshold</h4>
                      <p className="text-sm text-muted-foreground">Quality score triggers</p>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium">30%</div>
                      <div className="text-xs text-muted-foreground">of executions</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-center p-3 border rounded">
                    <div>
                      <h4 className="font-medium">Time Based</h4>
                      <p className="text-sm text-muted-foreground">Scheduled triggers</p>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium">25%</div>
                      <div className="text-xs text-muted-foreground">of executions</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
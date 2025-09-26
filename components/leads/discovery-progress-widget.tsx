"use client"

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search,
  Bot,
  Globe,
  Database,
  X,
  Minus,
  Maximize2,
  CheckCircle,
  XCircle,
  Clock,
  BarChart3,
  AlertCircle,
  Play,
  Pause,
  RotateCcw
} from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { useLeadDiscoveryQueue, useLeadDiscoveryActions, useLeadDiscoveryStats } from '@/stores/lead-discovery-store'
import type { LeadDiscoveryTask } from '@/stores/lead-discovery-store'

const taskIcons = {
  ai_search: <Search className="w-4 h-4" />,
  custom_crawler: <Bot className="w-4 h-4" />,
  jobspy: <Database className="w-4 h-4" />,
  crawl4ai: <Globe className="w-4 h-4" />
}

const statusColors = {
  pending: 'bg-yellow-500',
  running: 'bg-blue-500',
  completed: 'bg-green-500',
  failed: 'bg-red-500',
  cancelled: 'bg-gray-500'
}

const statusIcons = {
  pending: <Clock className="w-3 h-3" />,
  running: <RotateCcw className="w-3 h-3 animate-spin" />,
  completed: <CheckCircle className="w-3 h-3" />,
  failed: <XCircle className="w-3 h-3" />,
  cancelled: <X className="w-3 h-3" />
}

interface TaskProgressBarProps {
  task: LeadDiscoveryTask
  onCancel: (taskId: string) => void
}

const TaskProgressBar: React.FC<TaskProgressBarProps> = ({ task, onCancel }) => {
  const formatDuration = (startTime: Date, endTime?: Date) => {
    const end = endTime || new Date()
    const duration = Math.floor((end.getTime() - startTime.getTime()) / 1000)

    if (duration < 60) return `${duration}s`
    if (duration < 3600) return `${Math.floor(duration / 60)}m ${duration % 60}s`
    return `${Math.floor(duration / 3600)}h ${Math.floor((duration % 3600) / 60)}m`
  }

  return (
    <div className="space-y-2 p-3 border border-border rounded-lg bg-background/50 dark:bg-background/80">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {taskIcons[task.type]}
          <span className="text-sm font-medium capitalize">
            {task.type.replace('_', ' ')}
          </span>
          <Badge
            variant="secondary"
            className={`${statusColors[task.status]} text-white text-xs`}
          >
            {statusIcons[task.status]}
            {task.status}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {formatDuration(task.startTime, task.endTime)}
          </span>
          {task.status === 'running' && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onCancel(task.id)}
              className="h-6 w-6 p-0 hover:bg-red-100"
            >
              <X className="w-3 h-3" />
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-muted-foreground truncate flex-1 mr-2">
            {task.message}
          </span>
          <span className="text-muted-foreground">{task.progress}%</span>
        </div>
        <Progress value={task.progress} className="h-2" />
      </div>

      {task.results && task.results.length > 0 && (
        <div className="text-xs text-green-600">
          ✓ {task.results.length} leads found
        </div>
      )}

      {task.error && (
        <div className="text-xs text-red-600 truncate">
          ⚠ {task.error}
        </div>
      )}
    </div>
  )
}

export const DiscoveryProgressWidget: React.FC = () => {
  const { queue, isWidgetVisible, isWidgetMinimized, hasActiveTasks } = useLeadDiscoveryQueue()
  const {
    hideWidget,
    minimizeWidget,
    maximizeWidget,
    cancelTask,
    clearCompletedTasks,
    stopProcessing
  } = useLeadDiscoveryActions()
  const { getTotalResults, getAverageProcessingTime, getSuccessRate } = useLeadDiscoveryStats()

  const [isExpanded, setIsExpanded] = useState(false)

  // Auto-show widget when there are active tasks
  useEffect(() => {
    if (hasActiveTasks && !isWidgetVisible) {
      // Widget will be shown automatically by the store when tasks are added
    }
  }, [hasActiveTasks, isWidgetVisible])

  if (!isWidgetVisible) return null

  const activeTasks = queue.tasks.filter(t => t.status === 'running' || t.status === 'pending')
  const recentTasks = queue.tasks.slice(-5)

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 100, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 100, scale: 0.9 }}
        className="fixed bottom-6 right-6 z-50 max-w-md"
      >
        <Card className="shadow-2xl border-2 bg-background/95 backdrop-blur-sm dark:bg-background/95">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex -space-x-1">
                  {Object.entries(taskIcons).map(([type, icon]) => (
                    <div
                      key={type}
                      className="w-6 h-6 rounded-full bg-primary/10 border-2 border-background flex items-center justify-center"
                    >
                      {icon}
                    </div>
                  ))}
                </div>
                <h3 className="font-semibold text-sm text-foreground">Lead Discovery</h3>
                {queue.isProcessing && (
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                )}
              </div>

              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="h-6 w-6 p-0"
                >
                  <BarChart3 className="w-3 h-3" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={isWidgetMinimized ? maximizeWidget : minimizeWidget}
                  className="h-6 w-6 p-0"
                >
                  {isWidgetMinimized ? <Maximize2 className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={hideWidget}
                  className="h-6 w-6 p-0 hover:bg-red-100"
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
            </div>

            {/* Global Progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-foreground">Overall Progress</span>
                <span className="text-foreground">{Math.round(queue.globalProgress)}%</span>
              </div>
              <Progress value={queue.globalProgress} className="h-2" />
            </div>

            {/* Quick Stats */}
            <div className="flex gap-4 text-xs">
              <div className="text-center">
                <div className="font-medium text-blue-600">{queue.totalTasks}</div>
                <div className="text-muted-foreground">Total</div>
              </div>
              <div className="text-center">
                <div className="font-medium text-green-600">{queue.completedTasks}</div>
                <div className="text-muted-foreground">Done</div>
              </div>
              <div className="text-center">
                <div className="font-medium text-red-600">{queue.failedTasks}</div>
                <div className="text-muted-foreground">Failed</div>
              </div>
              <div className="text-center">
                <div className="font-medium text-purple-600">{getTotalResults()}</div>
                <div className="text-muted-foreground">Leads</div>
              </div>
            </div>
          </CardHeader>

          <AnimatePresence>
            {!isWidgetMinimized && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="overflow-hidden"
              >
                <CardContent className="pt-0 space-y-3">
                  {/* Active Tasks */}
                  {activeTasks.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium text-foreground">Active Tasks</h4>
                      {activeTasks.map(task => (
                        <TaskProgressBar
                          key={task.id}
                          task={task}
                          onCancel={cancelTask}
                        />
                      ))}
                    </div>
                  )}

                  {/* Recent Tasks (when not active) */}
                  {activeTasks.length === 0 && recentTasks.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium text-foreground">Recent Activity</h4>
                      {recentTasks.map(task => (
                        <TaskProgressBar
                          key={task.id}
                          task={task}
                          onCancel={cancelTask}
                        />
                      ))}
                    </div>
                  )}

                  {/* Expanded Stats */}
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-2 pt-2 border-t"
                    >
                      <h4 className="text-sm font-medium text-foreground">Statistics</h4>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-muted p-2 rounded">
                          <div className="font-medium">Success Rate</div>
                          <div className="text-green-600">{Math.round(getSuccessRate())}%</div>
                        </div>
                        <div className="bg-muted p-2 rounded">
                          <div className="font-medium">Avg Time</div>
                          <div className="text-blue-600">
                            {Math.round(getAverageProcessingTime() / 1000)}s
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex gap-2">
                    {queue.isProcessing && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={stopProcessing}
                        className="flex-1 text-xs"
                      >
                        <Pause className="w-3 h-3 mr-1" />
                        Pause All
                      </Button>
                    )}

                    {queue.completedTasks > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={clearCompletedTasks}
                        className="flex-1 text-xs"
                      >
                        Clear Done
                      </Button>
                    )}

                    {activeTasks.length === 0 && queue.tasks.length === 0 && (
                      <div className="text-center text-muted-foreground text-xs py-4">
                        No active lead discovery tasks
                      </div>
                    )}
                  </div>
                </CardContent>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      </motion.div>
    </AnimatePresence>
  )
}

export default DiscoveryProgressWidget
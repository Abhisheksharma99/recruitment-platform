import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'

export interface LeadDiscoveryTask {
  id: string
  type: 'ai_search' | 'custom_crawler' | 'jobspy' | 'crawl4ai'
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
  progress: number // 0-100
  message: string
  searchCriteria: any
  results: any[]
  startTime: Date
  endTime?: Date
  error?: string
  tokensUsed?: number
  source?: string
}

export interface LeadDiscoveryQueue {
  tasks: LeadDiscoveryTask[]
  isProcessing: boolean
  totalTasks: number
  completedTasks: number
  failedTasks: number
  globalProgress: number
}

interface LeadDiscoveryStore {
  // Queue state
  queue: LeadDiscoveryQueue

  // UI state
  isWidgetVisible: boolean
  isWidgetMinimized: boolean

  // Actions
  addTask: (task: Omit<LeadDiscoveryTask, 'id' | 'startTime' | 'progress' | 'status'>) => string
  updateTask: (taskId: string, updates: Partial<LeadDiscoveryTask>) => void
  removeTask: (taskId: string) => void
  clearCompletedTasks: () => void
  clearAllTasks: () => void
  cancelTask: (taskId: string) => void

  // Widget controls
  showWidget: () => void
  hideWidget: () => void
  toggleWidget: () => void
  minimizeWidget: () => void
  maximizeWidget: () => void

  // Queue management
  startProcessing: () => void
  stopProcessing: () => void
  getRunningTasks: () => LeadDiscoveryTask[]
  getPendingTasks: () => LeadDiscoveryTask[]
  getCompletedTasks: () => LeadDiscoveryTask[]
  getFailedTasks: () => LeadDiscoveryTask[]

  // Statistics
  getTotalResults: () => number
  getAverageProcessingTime: () => number
  getSuccessRate: () => number
}

export const useLeadDiscoveryStore = create<LeadDiscoveryStore>()(
  subscribeWithSelector((set, get) => ({
    // Initial state
    queue: {
      tasks: [],
      isProcessing: false,
      totalTasks: 0,
      completedTasks: 0,
      failedTasks: 0,
      globalProgress: 0
    },

    isWidgetVisible: false,
    isWidgetMinimized: false,

    // Actions
    addTask: (taskData) => {
      const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

      const newTask: LeadDiscoveryTask = {
        id: taskId,
        status: 'pending',
        progress: 0,
        startTime: new Date(),
        ...taskData
      }

      set((state) => ({
        queue: {
          ...state.queue,
          tasks: [...state.queue.tasks, newTask],
          totalTasks: state.queue.totalTasks + 1
        },
        isWidgetVisible: true // Auto-show widget when task is added
      }))

      return taskId
    },

    updateTask: (taskId, updates) => {
      set((state) => {
        const taskIndex = state.queue.tasks.findIndex(task => task.id === taskId)
        if (taskIndex === -1) return state

        const updatedTasks = [...state.queue.tasks]
        const currentTask = updatedTasks[taskIndex]

        // Update the task
        updatedTasks[taskIndex] = { ...currentTask, ...updates }

        // If status changed to completed or failed, update counters
        let completedTasks = state.queue.completedTasks
        let failedTasks = state.queue.failedTasks

        if (updates.status === 'completed' && currentTask.status !== 'completed') {
          completedTasks += 1
          updatedTasks[taskIndex].endTime = new Date()
        } else if (updates.status === 'failed' && currentTask.status !== 'failed') {
          failedTasks += 1
          updatedTasks[taskIndex].endTime = new Date()
        }

        // Calculate global progress
        const totalProgress = updatedTasks.reduce((sum, task) => sum + task.progress, 0)
        const globalProgress = updatedTasks.length > 0 ? totalProgress / updatedTasks.length : 0

        // Check if processing should stop
        const runningTasks = updatedTasks.filter(task =>
          task.status === 'running' || task.status === 'pending'
        )
        const isProcessing = runningTasks.length > 0

        return {
          queue: {
            ...state.queue,
            tasks: updatedTasks,
            completedTasks,
            failedTasks,
            globalProgress,
            isProcessing
          }
        }
      })
    },

    removeTask: (taskId) => {
      set((state) => {
        const taskToRemove = state.queue.tasks.find(task => task.id === taskId)
        const filteredTasks = state.queue.tasks.filter(task => task.id !== taskId)

        let completedTasks = state.queue.completedTasks
        let failedTasks = state.queue.failedTasks
        let totalTasks = state.queue.totalTasks - 1

        // Adjust counters if removing completed/failed task
        if (taskToRemove?.status === 'completed') {
          completedTasks -= 1
        } else if (taskToRemove?.status === 'failed') {
          failedTasks -= 1
        }

        return {
          queue: {
            ...state.queue,
            tasks: filteredTasks,
            totalTasks,
            completedTasks,
            failedTasks
          }
        }
      })
    },

    clearCompletedTasks: () => {
      set((state) => ({
        queue: {
          ...state.queue,
          tasks: state.queue.tasks.filter(task =>
            task.status !== 'completed' && task.status !== 'failed'
          ),
          completedTasks: 0,
          failedTasks: 0,
          totalTasks: state.queue.tasks.filter(task =>
            task.status !== 'completed' && task.status !== 'failed'
          ).length
        }
      }))
    },

    clearAllTasks: () => {
      set((state) => ({
        queue: {
          tasks: [],
          isProcessing: false,
          totalTasks: 0,
          completedTasks: 0,
          failedTasks: 0,
          globalProgress: 0
        }
      }))
    },

    cancelTask: (taskId) => {
      get().updateTask(taskId, {
        status: 'cancelled',
        progress: 0,
        endTime: new Date(),
        message: 'Task cancelled by user'
      })
    },

    // Widget controls
    showWidget: () => set({ isWidgetVisible: true }),
    hideWidget: () => set({ isWidgetVisible: false }),
    toggleWidget: () => set((state) => ({ isWidgetVisible: !state.isWidgetVisible })),
    minimizeWidget: () => set({ isWidgetMinimized: true }),
    maximizeWidget: () => set({ isWidgetMinimized: false }),

    // Queue management
    startProcessing: () => {
      set((state) => ({
        queue: { ...state.queue, isProcessing: true }
      }))
    },

    stopProcessing: () => {
      set((state) => ({
        queue: { ...state.queue, isProcessing: false }
      }))
    },

    getRunningTasks: () => {
      return get().queue.tasks.filter(task => task.status === 'running')
    },

    getPendingTasks: () => {
      return get().queue.tasks.filter(task => task.status === 'pending')
    },

    getCompletedTasks: () => {
      return get().queue.tasks.filter(task => task.status === 'completed')
    },

    getFailedTasks: () => {
      return get().queue.tasks.filter(task => task.status === 'failed')
    },

    // Statistics
    getTotalResults: () => {
      return get().queue.tasks.reduce((total, task) => {
        return total + (task.results?.length || 0)
      }, 0)
    },

    getAverageProcessingTime: () => {
      const completedTasks = get().getCompletedTasks()
      if (completedTasks.length === 0) return 0

      const totalTime = completedTasks.reduce((sum, task) => {
        if (task.endTime && task.startTime) {
          return sum + (task.endTime.getTime() - task.startTime.getTime())
        }
        return sum
      }, 0)

      return totalTime / completedTasks.length
    },

    getSuccessRate: () => {
      const { completedTasks, failedTasks } = get().queue
      const total = completedTasks + failedTasks
      if (total === 0) return 0
      return (completedTasks / total) * 100
    }
  }))
)

// Utility hooks
export const useLeadDiscoveryQueue = () => {
  const queue = useLeadDiscoveryStore((state) => state.queue)
  const isWidgetVisible = useLeadDiscoveryStore((state) => state.isWidgetVisible)
  const isWidgetMinimized = useLeadDiscoveryStore((state) => state.isWidgetMinimized)

  return {
    queue,
    isWidgetVisible,
    isWidgetMinimized,
    hasActiveTasks: queue.tasks.filter(t => t.status === 'running' || t.status === 'pending').length > 0,
    hasCompletedTasks: queue.completedTasks > 0,
    hasFailedTasks: queue.failedTasks > 0
  }
}

export const useLeadDiscoveryActions = () => {
  return {
    addTask: useLeadDiscoveryStore((state) => state.addTask),
    updateTask: useLeadDiscoveryStore((state) => state.updateTask),
    removeTask: useLeadDiscoveryStore((state) => state.removeTask),
    cancelTask: useLeadDiscoveryStore((state) => state.cancelTask),
    clearCompletedTasks: useLeadDiscoveryStore((state) => state.clearCompletedTasks),
    clearAllTasks: useLeadDiscoveryStore((state) => state.clearAllTasks),
    showWidget: useLeadDiscoveryStore((state) => state.showWidget),
    hideWidget: useLeadDiscoveryStore((state) => state.hideWidget),
    toggleWidget: useLeadDiscoveryStore((state) => state.toggleWidget),
    minimizeWidget: useLeadDiscoveryStore((state) => state.minimizeWidget),
    maximizeWidget: useLeadDiscoveryStore((state) => state.maximizeWidget),
    startProcessing: useLeadDiscoveryStore((state) => state.startProcessing),
    stopProcessing: useLeadDiscoveryStore((state) => state.stopProcessing)
  }
}

export const useLeadDiscoveryStats = () => {
  return {
    getTotalResults: useLeadDiscoveryStore((state) => state.getTotalResults),
    getAverageProcessingTime: useLeadDiscoveryStore((state) => state.getAverageProcessingTime),
    getSuccessRate: useLeadDiscoveryStore((state) => state.getSuccessRate),
    getRunningTasks: useLeadDiscoveryStore((state) => state.getRunningTasks),
    getPendingTasks: useLeadDiscoveryStore((state) => state.getPendingTasks),
    getCompletedTasks: useLeadDiscoveryStore((state) => state.getCompletedTasks),
    getFailedTasks: useLeadDiscoveryStore((state) => state.getFailedTasks)
  }
}
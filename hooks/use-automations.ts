import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type {
  AutomationConfig,
  AutomationStatus,
  AutomationRunResult,
  ScheduledPost,
  AutomationLogEntry,
} from '@/types/automation'

// Query Keys
export const automationKeys = {
  all: ['automations'] as const,
  config: () => [...automationKeys.all, 'config'] as const,
  status: () => [...automationKeys.all, 'status'] as const,
  logs: () => [...automationKeys.all, 'logs'] as const,
  scheduledPosts: () => [...automationKeys.all, 'scheduled-posts'] as const,
}

// API Functions
async function fetchAutomationConfig(): Promise<AutomationConfig> {
  const res = await fetch('/api/automations/config')
  if (!res.ok) throw new Error('Failed to fetch automation config')
  const data = await res.json()
  return data.config
}

async function updateAutomationConfig(updates: Partial<AutomationConfig>): Promise<AutomationConfig> {
  const res = await fetch('/api/automations/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  })
  if (!res.ok) throw new Error('Failed to update automation config')
  const data = await res.json()
  return data.config
}

async function fetchAutomationStatus(): Promise<AutomationStatus> {
  const res = await fetch('/api/automations/run')
  if (!res.ok) throw new Error('Failed to fetch automation status')
  const data = await res.json()
  return data.status
}

async function runAutomation(overrides?: Partial<AutomationConfig>): Promise<AutomationRunResult> {
  const res = await fetch('/api/automations/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(overrides || {}),
  })
  if (!res.ok) throw new Error('Failed to run automation')
  const data = await res.json()
  return data.result
}

async function fetchScheduledPosts(): Promise<ScheduledPost[]> {
  const res = await fetch('/api/automations/auto-post')
  if (!res.ok) throw new Error('Failed to fetch scheduled posts')
  const data = await res.json()
  return data.posts
}

async function addScheduledPost(post: Partial<ScheduledPost>): Promise<ScheduledPost[]> {
  const res = await fetch('/api/automations/auto-post', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(post),
  })
  if (!res.ok) throw new Error('Failed to add scheduled post')
  const data = await res.json()
  return data.posts
}

async function deleteScheduledPost(postId: string): Promise<ScheduledPost[]> {
  const res = await fetch(`/api/automations/auto-post?id=${postId}`, {
    method: 'DELETE',
  })
  if (!res.ok) throw new Error('Failed to delete scheduled post')
  const data = await res.json()
  return data.posts
}

async function runAutoPost(): Promise<{ published: number; logEntries: AutomationLogEntry[] }> {
  const res = await fetch('/api/automations/auto-post', {
    method: 'POST',
  })
  if (!res.ok) throw new Error('Failed to run auto-post')
  return res.json()
}

// Hooks
export function useAutomationConfig() {
  return useQuery({
    queryKey: automationKeys.config(),
    queryFn: fetchAutomationConfig,
    staleTime: 5 * 60 * 1000,
  })
}

export function useAutomationStatus() {
  return useQuery({
    queryKey: automationKeys.status(),
    queryFn: fetchAutomationStatus,
    staleTime: 30 * 1000,
    refetchInterval: 30 * 1000,
  })
}

export function useUpdateAutomationConfig() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateAutomationConfig,
    onSuccess: (config) => {
      toast.success('Automation config updated')
      queryClient.setQueryData(automationKeys.config(), config)
      queryClient.invalidateQueries({ queryKey: automationKeys.status() })
    },
    onError: (error: Error) => {
      toast.error(`Failed to update config: ${error.message}`)
    },
  })
}

export function useRunAutomation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: runAutomation,
    onSuccess: (result) => {
      const msg = `Scanned ${result.scanned} posts, generated ${result.generated} replies, posted ${result.posted}, queued ${result.queued}`
      toast.success(msg)
      queryClient.invalidateQueries({ queryKey: automationKeys.status() })
      queryClient.invalidateQueries({ queryKey: automationKeys.logs() })
    },
    onError: (error: Error) => {
      toast.error(`Automation run failed: ${error.message}`)
    },
  })
}

export function useScheduledPosts() {
  return useQuery({
    queryKey: automationKeys.scheduledPosts(),
    queryFn: fetchScheduledPosts,
    staleTime: 60 * 1000,
  })
}

export function useAddScheduledPost() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: addScheduledPost,
    onSuccess: (posts) => {
      toast.success('Scheduled post added')
      queryClient.setQueryData(automationKeys.scheduledPosts(), posts)
    },
    onError: (error: Error) => {
      toast.error(`Failed to add scheduled post: ${error.message}`)
    },
  })
}

export function useDeleteScheduledPost() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteScheduledPost,
    onSuccess: (posts) => {
      toast.success('Scheduled post removed')
      queryClient.setQueryData(automationKeys.scheduledPosts(), posts)
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete post: ${error.message}`)
    },
  })
}

export function useRunAutoPost() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: runAutoPost,
    onSuccess: (data) => {
      if (data.published > 0) {
        toast.success(`Published ${data.published} post(s)`)
      } else {
        toast.info('No posts due for publishing')
      }
      queryClient.invalidateQueries({ queryKey: automationKeys.scheduledPosts() })
      queryClient.invalidateQueries({ queryKey: automationKeys.status() })
    },
    onError: (error: Error) => {
      toast.error(`Auto-post failed: ${error.message}`)
    },
  })
}

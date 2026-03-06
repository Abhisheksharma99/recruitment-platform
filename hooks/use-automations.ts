import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type {
  AutomationConfig,
  AutomationStatus,
  AutomationRunResult,
  ScheduledPost,
  AutomationLogEntry,
  Product,
} from '@/types/automation'

// Query Keys
export const automationKeys = {
  all: ['automations'] as const,
  config: () => [...automationKeys.all, 'config'] as const,
  status: () => [...automationKeys.all, 'status'] as const,
  logs: () => [...automationKeys.all, 'logs'] as const,
  scheduledPosts: () => [...automationKeys.all, 'scheduled-posts'] as const,
  products: () => [...automationKeys.all, 'products'] as const,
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

// ---- Product Hooks ----

async function fetchProducts(): Promise<Product[]> {
  const res = await fetch('/api/automations/products')
  if (!res.ok) throw new Error('Failed to fetch products')
  const data = await res.json()
  return data.products
}

async function addProduct(product: Partial<Product>): Promise<Product[]> {
  const res = await fetch('/api/automations/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(product),
  })
  if (!res.ok) throw new Error('Failed to add product')
  const data = await res.json()
  return data.products
}

async function updateProduct(product: Partial<Product>): Promise<Product[]> {
  const res = await fetch('/api/automations/products', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(product),
  })
  if (!res.ok) throw new Error('Failed to update product')
  const data = await res.json()
  return data.products
}

async function deleteProduct(productId: string): Promise<Product[]> {
  const res = await fetch(`/api/automations/products?id=${productId}`, {
    method: 'DELETE',
  })
  if (!res.ok) throw new Error('Failed to delete product')
  const data = await res.json()
  return data.products
}

async function generatePost(params: { productId: string; subreddit: string }): Promise<{ title: string; body: string }> {
  const res = await fetch('/api/automations/products/generate-post', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  if (!res.ok) throw new Error('Failed to generate post')
  const data = await res.json()
  return { title: data.title, body: data.body }
}

export function useProducts() {
  return useQuery({
    queryKey: automationKeys.products(),
    queryFn: fetchProducts,
    staleTime: 5 * 60 * 1000,
  })
}

export function useAddProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: addProduct,
    onSuccess: (products) => {
      toast.success('Product added')
      queryClient.setQueryData(automationKeys.products(), products)
    },
    onError: (error: Error) => {
      toast.error(`Failed to add product: ${error.message}`)
    },
  })
}

export function useUpdateProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateProduct,
    onSuccess: (products) => {
      toast.success('Product updated')
      queryClient.setQueryData(automationKeys.products(), products)
    },
    onError: (error: Error) => {
      toast.error(`Failed to update product: ${error.message}`)
    },
  })
}

export function useDeleteProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteProduct,
    onSuccess: (products) => {
      toast.success('Product deleted')
      queryClient.setQueryData(automationKeys.products(), products)
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete product: ${error.message}`)
    },
  })
}

export function useGeneratePost() {
  return useMutation({
    mutationFn: generatePost,
    onError: (error: Error) => {
      toast.error(`Failed to generate post: ${error.message}`)
    },
  })
}

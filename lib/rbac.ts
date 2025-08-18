// lib/rbac.ts - Role-Based Access Control utilities

export type UserRole = 'admin' | 'recruiter' | 'super_admin' | 'hiring_manager' | 'user'

export interface Permission {
  resource: string
  action: string
  role: UserRole[]
}

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
}

// Permission definitions
export const PERMISSIONS: Permission[] = [
  // Candidate permissions
  {
    resource: 'candidates',
    action: 'read',
    role: ['admin', 'recruiter', 'super_admin', 'hiring_manager']
  },
  {
    resource: 'candidates',
    action: 'create',
    role: ['admin', 'super_admin']
  },
  {
    resource: 'candidates',
    action: 'update',
    role: ['admin', 'super_admin']
  },
  {
    resource: 'candidates',
    action: 'delete',
    role: ['admin', 'super_admin']
  },
  {
    resource: 'candidates',
    action: 'bulk_upload',
    role: ['admin', 'recruiter', 'super_admin']
  },

  // Messaging permissions
  {
    resource: 'messages',
    action: 'read',
    role: ['admin', 'recruiter', 'super_admin', 'hiring_manager']
  },
  {
    resource: 'messages',
    action: 'send',
    role: ['admin', 'recruiter', 'super_admin']
  },

  // Pipeline permissions
  {
    resource: 'pipeline',
    action: 'read',
    role: ['admin', 'recruiter', 'super_admin', 'hiring_manager']
  },
  {
    resource: 'pipeline',
    action: 'manage',
    role: ['admin', 'recruiter', 'super_admin']
  },

  // Job permissions
  {
    resource: 'jobs',
    action: 'read',
    role: ['admin', 'recruiter', 'super_admin', 'hiring_manager']
  },
  {
    resource: 'jobs',
    action: 'create',
    role: ['admin', 'recruiter', 'super_admin']
  },
  {
    resource: 'jobs',
    action: 'update',
    role: ['admin', 'recruiter', 'super_admin']
  },
  {
    resource: 'jobs',
    action: 'delete',
    role: ['admin', 'super_admin']
  },

  // Application permissions
  {
    resource: 'applications',
    action: 'read',
    role: ['admin', 'recruiter', 'super_admin', 'hiring_manager']
  },
  {
    resource: 'applications',
    action: 'update_status',
    role: ['admin', 'recruiter', 'super_admin']
  },

  // Settings permissions
  {
    resource: 'settings',
    action: 'read',
    role: ['admin', 'super_admin']
  },
  {
    resource: 'settings',
    action: 'update',
    role: ['super_admin']
  }
]

/**
 * Check if user has permission for specific resource and action
 */
export function hasPermission(
  user: User | null, 
  resource: string, 
  action: string
): boolean {
  if (!user) return false

  const permission = PERMISSIONS.find(
    p => p.resource === resource && p.action === action
  )

  if (!permission) return false

  return permission.role.includes(user.role)
}

/**
 * Get all permissions for a user
 */
export function getUserPermissions(user: User | null): Permission[] {
  if (!user) return []

  return PERMISSIONS.filter(permission => 
    permission.role.includes(user.role)
  )
}

/**
 * Check if user can access a specific feature/page
 */
export function canAccessFeature(user: User | null, feature: string): boolean {
  if (!user) return false

  switch (feature) {
    case 'candidates':
      return hasPermission(user, 'candidates', 'read')
    case 'pipeline':
      return hasPermission(user, 'pipeline', 'read')
    case 'messages':
      return hasPermission(user, 'messages', 'read')
    case 'jobs':
      return hasPermission(user, 'jobs', 'read')
    case 'applications':
      return hasPermission(user, 'applications', 'read')
    case 'settings':
      return hasPermission(user, 'settings', 'read')
    case 'analytics':
      return ['admin', 'super_admin'].includes(user.role)
    case 'user_management':
      return user.role === 'super_admin'
    default:
      return false
  }
}

/**
 * Get role display name
 */
export function getRoleDisplayName(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin'
    case 'admin':
      return 'Admin'
    case 'recruiter':
      return 'Recruiter'
    case 'hiring_manager':
      return 'Hiring Manager'
    case 'user':
      return 'User'
    default:
      return 'Unknown'
  }
}

/**
 * Get role color for badges
 */
export function getRoleColor(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return 'bg-purple-100 text-purple-800'
    case 'admin':
      return 'bg-red-100 text-red-800'
    case 'recruiter':
      return 'bg-blue-100 text-blue-800'
    case 'hiring_manager':
      return 'bg-green-100 text-green-800'
    case 'user':
      return 'bg-gray-100 text-gray-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

/**
 * Navigation menu items based on user permissions
 */
export function getNavigationItems(user: User | null) {
  if (!user) return []

  const items = []

  if (canAccessFeature(user, 'candidates')) {
    items.push({
      name: 'Candidates',
      href: '/candidates',
      icon: 'Users'
    })
  }

  if (canAccessFeature(user, 'jobs')) {
    items.push({
      name: 'Jobs',
      href: '/jobs',
      icon: 'Briefcase'
    })
  }

  if (canAccessFeature(user, 'applications')) {
    items.push({
      name: 'Applications',
      href: '/applications',
      icon: 'FileText'
    })
  }

  if (canAccessFeature(user, 'pipeline')) {
    items.push({
      name: 'Pipeline',
      href: '/pipeline',
      icon: 'GitBranch'
    })
  }

  if (canAccessFeature(user, 'messages')) {
    items.push({
      name: 'Messages',
      href: '/messages',
      icon: 'MessageSquare'
    })
  }

  if (canAccessFeature(user, 'analytics')) {
    items.push({
      name: 'Analytics',
      href: '/analytics',
      icon: 'BarChart'
    })
  }

  if (canAccessFeature(user, 'settings')) {
    items.push({
      name: 'Settings',
      href: '/settings',
      icon: 'Settings'
    })
  }

  return items
}
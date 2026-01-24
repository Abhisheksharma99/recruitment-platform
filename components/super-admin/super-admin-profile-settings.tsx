"use client"

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger,
  ResponsiveModalFooter
} from "@/components/ui/responsive-modal"
import {
  User,
  Lock,
  Shield,
  AlertTriangle,
  CheckCircle,
  Key,
  Mail,
  Calendar,
  MapPin,
  Loader2,
  Info,
  Database,
  FileText
} from 'lucide-react'
import { toast } from 'sonner'

interface Profile {
  id: string
  email: string
  name: string
  role: string
  createdAt: string | null
  lastLoginAt: string | null
  lastLoginIp: string | null
  isEnvBased?: boolean
}

export function SuperAdminProfileSettings() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Profile update
  const [name, setName] = useState('')

  // Password change
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordStrength, setPasswordStrength] = useState<'weak' | 'medium' | 'strong'>('weak')
  const [showPasswordModal, setShowPasswordModal] = useState(false)

  // Create DB account
  const [showCreateDbModal, setShowCreateDbModal] = useState(false)
  const [dbPassword, setDbPassword] = useState('')
  const [dbConfirmPassword, setDbConfirmPassword] = useState('')

  useEffect(() => {
    fetchProfile()
  }, [])

  useEffect(() => {
    if (profile) {
      setName(profile.name)
    }
  }, [profile])

  useEffect(() => {
    checkPasswordStrength(newPassword)
  }, [newPassword])

  const fetchProfile = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/super-admin/profile', {
        credentials: 'include'
      })
      if (!response.ok) throw new Error('Failed to fetch profile')

      const data = await response.json()
      setProfile(data.profile)
    } catch (error) {
      console.error('Error fetching profile:', error)
      toast.error('Failed to load profile')
    } finally {
      setLoading(false)
    }
  }

  const checkPasswordStrength = (password: string) => {
    if (password.length < 8) {
      setPasswordStrength('weak')
      return
    }

    const hasUpperCase = /[A-Z]/.test(password)
    const hasLowerCase = /[a-z]/.test(password)
    const hasNumbers = /\d/.test(password)
    const hasSpecialChar = /[@$!%*?&]/.test(password)

    const strengthScore = [hasUpperCase, hasLowerCase, hasNumbers, hasSpecialChar].filter(Boolean).length

    if (strengthScore >= 4 && password.length >= 12) {
      setPasswordStrength('strong')
    } else if (strengthScore >= 3 && password.length >= 8) {
      setPasswordStrength('medium')
    } else {
      setPasswordStrength('weak')
    }
  }

  const handleUpdateProfile = async () => {
    try {
      setSaving(true)

      const response = await fetch('/api/super-admin/profile', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update profile')
      }

      const data = await response.json()
      setProfile(data.profile)
      toast.success('Profile updated successfully')
    } catch (error: any) {
      console.error('Error updating profile:', error)
      toast.error(error.message || 'Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async () => {
    try {
      if (newPassword !== confirmPassword) {
        toast.error('New password and confirm password do not match')
        return
      }

      if (passwordStrength === 'weak') {
        toast.error('Please use a stronger password')
        return
      }

      setSaving(true)

      const response = await fetch('/api/super-admin/profile/password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword
        })
      })

      const data = await response.json()

      if (data.requiresEnvUpdate) {
        // Show env update instructions
        toast.info('Environment-based super admin detected', {
          description: 'Password change requires .env file update',
          duration: 10000
        })

        setShowPasswordModal(false)

        // Show instructions modal
        alert(
          'To change your password:\n\n' +
          data.instructions.join('\n') +
          '\n\nNote: After updating .env and restarting, your new password will be active.'
        )
      } else if (data.success) {
        toast.success('Password changed successfully')
        setShowPasswordModal(false)
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
      } else {
        throw new Error(data.error || 'Failed to change password')
      }
    } catch (error: any) {
      console.error('Error changing password:', error)
      toast.error(error.message || 'Failed to change password')
    } finally {
      setSaving(false)
    }
  }

  const handleCreateDbAccount = async () => {
    try {
      if (dbPassword !== dbConfirmPassword) {
        toast.error('Passwords do not match')
        return
      }

      if (dbPassword.length < 8) {
        toast.error('Password must be at least 8 characters')
        return
      }

      setSaving(true)

      const response = await fetch('/api/super-admin/profile/password', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: dbPassword })
      })

      if (!response.ok) {
        const error = await response.json()

        // If account already exists, offer to reset password
        if (error.error?.includes('already exists')) {
          const resetPassword = confirm(
            'A database account already exists for this email.\n\n' +
            'Would you like to reset its password instead?'
          )

          if (resetPassword) {
            // Use the manage-accounts API to reset password
            const resetResponse = await fetch('/api/super-admin/manage-accounts', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'reset_password',
                email: profile?.email,
                newPassword: dbPassword
              })
            })

            const resetData = await resetResponse.json()

            if (resetResponse.ok && resetData.success) {
              toast.success('Password reset successfully! You can now login with the new password.')
              setShowCreateDbModal(false)
              setDbPassword('')
              setDbConfirmPassword('')
              return
            } else {
              throw new Error(resetData.error || 'Failed to reset password')
            }
          }
          return
        }

        throw new Error(error.error || 'Failed to create account')
      }

      const data = await response.json()
      toast.success('Database account created successfully')
      setShowCreateDbModal(false)
      setDbPassword('')
      setDbConfirmPassword('')

      // Refresh profile
      await fetchProfile()
    } catch (error: any) {
      console.error('Error creating DB account:', error)
      toast.error(error.message || 'Failed to create account')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (!profile) {
    return (
      <Card>
        <CardContent className="py-12">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>Failed to load profile</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  const getPasswordStrengthColor = () => {
    switch (passwordStrength) {
      case 'weak': return 'bg-red-500'
      case 'medium': return 'bg-yellow-500'
      case 'strong': return 'bg-green-500'
    }
  }

  const getPasswordStrengthText = () => {
    switch (passwordStrength) {
      case 'weak': return 'Weak'
      case 'medium': return 'Medium'
      case 'strong': return 'Strong'
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Super Admin Profile
              </CardTitle>
              <CardDescription>
                Manage your super admin account settings
              </CardDescription>
            </div>
            <Badge className="bg-purple-100 text-purple-700">
              <Shield className="h-3 w-3 mr-1" />
              SUPER ADMIN
            </Badge>
          </div>
        </CardHeader>
      </Card>

      {/* Environment-based warning */}
      {profile.isEnvBased && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-2">
              <p>
                <strong>Environment-based Account:</strong> Your super admin account is configured via environment variables.
              </p>
              <p className="text-sm">
                To enable database-backed password changes, create a database account below.
              </p>
              <Button
                onClick={() => setShowCreateDbModal(true)}
                variant="outline"
                size="sm"
                className="mt-2"
              >
                <Database className="h-4 w-4 mr-2" />
                Create Database Account
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Profile Information</CardTitle>
              <CardDescription>Update your personal information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">
                  <Mail className="h-4 w-4 inline mr-2" />
                  Email
                </Label>
                <Input
                  id="email"
                  value={profile.email}
                  disabled
                  className="bg-muted"
                />
                <p className="text-xs text-muted-foreground">
                  Email cannot be changed for super admin accounts
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="name">
                  <User className="h-4 w-4 inline mr-2" />
                  Name
                </Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={profile.isEnvBased}
                  placeholder="Enter your name"
                />
                {profile.isEnvBased && (
                  <p className="text-xs text-muted-foreground">
                    Create a database account to edit your name
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Role</Label>
                <div className="flex items-center gap-2">
                  <Badge className="bg-purple-100 text-purple-700">
                    <Shield className="h-3 w-3 mr-1" />
                    Super Administrator
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    Highest level of access
                  </span>
                </div>
              </div>

              {!profile.isEnvBased && (
                <Button
                  onClick={handleUpdateProfile}
                  disabled={saving || name === profile.name}
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save Changes'
                  )}
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Password & Security</CardTitle>
              <CardDescription>Manage your account security settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start justify-between p-4 border rounded-lg">
                <div className="flex items-start gap-3">
                  <Lock className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="font-medium">Password</p>
                    <p className="text-sm text-muted-foreground">
                      {profile.isEnvBased
                        ? 'Configured via environment variable'
                        : 'Last changed: Never or unknown'
                      }
                    </p>
                  </div>
                </div>
                <Button onClick={() => setShowPasswordModal(true)}>
                  Change Password
                </Button>
              </div>

              <div className="flex items-start justify-between p-4 border rounded-lg bg-muted/30">
                <div className="flex items-start gap-3">
                  <Shield className="h-5 w-5 text-green-600 mt-0.5" />
                  <div>
                    <p className="font-medium">Two-Factor Authentication</p>
                    <p className="text-sm text-muted-foreground">
                      Coming soon - Add an extra layer of security
                    </p>
                  </div>
                </div>
                <Button disabled variant="outline">
                  Enable 2FA
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Activity Tab */}
        <TabsContent value="activity" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Account Activity</CardTitle>
              <CardDescription>View your account activity and login history</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {profile.createdAt && (
                <div className="flex items-center gap-3 p-3 border rounded-lg">
                  <Calendar className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Account Created</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(profile.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              )}

              {profile.lastLoginAt && (
                <div className="flex items-center gap-3 p-3 border rounded-lg">
                  <Key className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Last Login</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(profile.lastLoginAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              )}

              {profile.lastLoginIp && (
                <div className="flex items-center gap-3 p-3 border rounded-lg">
                  <MapPin className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Last Login IP</p>
                    <p className="text-xs text-muted-foreground font-mono">
                      {profile.lastLoginIp}
                    </p>
                  </div>
                </div>
              )}

              {!profile.createdAt && !profile.lastLoginAt && (
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    Activity tracking is not available for environment-based super admin accounts.
                    Create a database account to enable activity tracking.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Password Change Modal */}
      <ResponsiveModal open={showPasswordModal} onOpenChange={setShowPasswordModal}>
        <ResponsiveModalContent className="max-w-md">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              Change Password
            </ResponsiveModalTitle>
            <ResponsiveModalDescription>
              Enter your current password and choose a new secure password
            </ResponsiveModalDescription>
          </ResponsiveModalHeader>

          <div className="space-y-4 p-6">
            <div className="space-y-2">
              <Label htmlFor="current-password">Current Password</Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
              />
              {newPassword && (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full ${getPasswordStrengthColor()} transition-all`}
                        style={{
                          width: passwordStrength === 'weak' ? '33%' : passwordStrength === 'medium' ? '66%' : '100%'
                        }}
                      />
                    </div>
                    <span className="text-xs font-medium">{getPasswordStrengthText()}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Must be 8+ characters with uppercase, lowercase, number, and special character
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
              />
            </div>
          </div>

          <ResponsiveModalFooter>
            <Button variant="outline" onClick={() => setShowPasswordModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleChangePassword}
              disabled={saving || !currentPassword || !newPassword || !confirmPassword}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Changing...
                </>
              ) : (
                'Change Password'
              )}
            </Button>
          </ResponsiveModalFooter>
        </ResponsiveModalContent>
      </ResponsiveModal>

      {/* Create DB Account Modal */}
      <ResponsiveModal open={showCreateDbModal} onOpenChange={setShowCreateDbModal}>
        <ResponsiveModalContent className="max-w-md">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Create Database Account
            </ResponsiveModalTitle>
            <ResponsiveModalDescription>
              Convert your environment-based account to a database-backed account for easier password management
            </ResponsiveModalDescription>
          </ResponsiveModalHeader>

          <div className="space-y-4 p-6">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription className="text-sm">
                After creating a database account, you'll be able to change your password directly from this interface without updating .env files.
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label htmlFor="db-password">Password</Label>
              <Input
                id="db-password"
                type="password"
                value={dbPassword}
                onChange={(e) => setDbPassword(e.target.value)}
                placeholder="Enter password"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="db-confirm-password">Confirm Password</Label>
              <Input
                id="db-confirm-password"
                type="password"
                value={dbConfirmPassword}
                onChange={(e) => setDbConfirmPassword(e.target.value)}
                placeholder="Confirm password"
              />
            </div>

            <p className="text-xs text-muted-foreground">
              Password requirements: 8+ characters, uppercase, lowercase, number, and special character
            </p>
          </div>

          <ResponsiveModalFooter>
            <Button variant="outline" onClick={() => setShowCreateDbModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateDbAccount}
              disabled={saving || !dbPassword || !dbConfirmPassword || dbPassword !== dbConfirmPassword}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Account'
              )}
            </Button>
          </ResponsiveModalFooter>
        </ResponsiveModalContent>
      </ResponsiveModal>
    </div>
  )
}

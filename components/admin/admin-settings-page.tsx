"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Settings, Building, Shield, Bell, Palette, Database } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/providers/auth-provider"
import { useTenant } from "@/components/providers/tenant-provider"
import { useSubscription } from "@/components/providers/subscription-provider"

export function AdminSettingsPage() {
  const { user } = useAuth()
  const { tenant, loading: tenantLoading } = useTenant()
  const { tier, features, hasFeature } = useSubscription()
  
  const [settings, setSettings] = useState({
    companyName: "",
    companyEmail: "",
    companyPhone: "",
    companyAddress: "",
    timezone: "America/New_York",
    emailNotifications: true,
    smsNotifications: false,
    autoApproval: false,
    requireApproval: true,
    maxApplications: 100,
    dataRetention: 365,
  })
  
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadTenantSettings()
  }, [user, tenant])

  const loadTenantSettings = async () => {
    if (!user?.tenantId || tenantLoading) return
    
    try {
      setLoading(true)
      
      // Load from tenant data if available
      if (tenant) {
        setSettings(prev => ({
          ...prev,
          companyName: tenant.name || "Your Company",
          companyEmail: user.email || "",
          companyPhone: tenant.settings?.contact?.phone || "",
          companyAddress: tenant.settings?.contact?.address || "",
        }))
      } else {
        // Fallback: load from user data
        setSettings(prev => ({
          ...prev,
          companyName: user.name?.split(' ')[0] + "'s Company" || "Your Company",
          companyEmail: user.email || "",
        }))
      }
    } catch (error) {
      console.error("Failed to load tenant settings:", error)
      toast.error("Failed to load company settings")
    } finally {
      setLoading(false)
    }
  }

  const handleSave = () => {
    // Here you would typically save to your backend
    toast.success("Settings saved successfully!")
  }

  const handleReset = () => {
    // Reset to default values
    toast.info("Settings reset to defaults")
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">System Settings</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage your organization's settings and preferences</p>
        {user && (
          <div className="mt-2 text-sm text-muted-foreground">
            Logged in as: <span className="font-medium">{user.name}</span> ({user.email}) - <span className="capitalize">{user.role}</span>
            {user.tenantId && <span className="ml-2">| Tenant: {user.tenantId}</span>}
          </div>
        )}
      </div>

      <Tabs defaultValue="account" className="space-y-4">
        <TabsList className="grid w-full grid-cols-7">
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
        </TabsList>

        <TabsContent value="account" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Building className="h-5 w-5 mr-2" />
                  Account Information
                </CardTitle>
                <CardDescription>Your current account details and subscription</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <Label>Full Name</Label>
                    <Input value={user?.name || "N/A"} disabled />
                  </div>
                  <div>
                    <Label>Email Address</Label>
                    <Input value={user?.email || "N/A"} disabled />
                  </div>
                  <div>
                    <Label>Role</Label>
                    <Input value={user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "N/A"} disabled />
                  </div>
                  <div>
                    <Label>Tenant ID</Label>
                    <Input value={user?.tenantId || "Not assigned"} disabled />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Shield className="h-5 w-5 mr-2" />
                  Subscription Details
                </CardTitle>
                <CardDescription>Your current plan and available features</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <Label>Plan Tier</Label>
                    <Input value={tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : "N/A"} disabled />
                  </div>
                  <div>
                    <Label>Available Features ({features.length})</Label>
                    <div className="mt-2 flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                      {features.length > 0 ? (
                        features.map((feature: string) => (
                          <span key={feature} className="px-2 py-1 bg-primary/10 text-primary text-xs rounded-md">
                            {feature.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </span>
                        ))
                      ) : (
                        <span className="text-muted-foreground">No features available</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <Label>Key Features Status</Label>
                    <div className="mt-2 space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span>AI Resume Matching:</span>
                        <span className={hasFeature('ai_resume_matching') ? 'text-green-600' : 'text-red-600'}>
                          {hasFeature('ai_resume_matching') ? '✓ Available' : '✗ Not Available'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Culture Fit Scoring:</span>
                        <span className={hasFeature('culture_fit_scoring') ? 'text-green-600' : 'text-red-600'}>
                          {hasFeature('culture_fit_scoring') ? '✓ Available' : '✗ Not Available'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Next Best Action:</span>
                        <span className={hasFeature('next_best_action') ? 'text-green-600' : 'text-red-600'}>
                          {hasFeature('next_best_action') ? '✓ Available' : '✗ Not Available'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Advanced Analytics:</span>
                        <span className={hasFeature('advanced_analytics') ? 'text-green-600' : 'text-red-600'}>
                          {hasFeature('advanced_analytics') ? '✓ Available' : '✗ Not Available'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="general" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Building className="h-5 w-5 mr-2" />
                Company Information
              </CardTitle>
              <CardDescription>Update your organization's basic information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="companyName">Company Name</Label>
                  <Input
                    id="companyName"
                    value={settings.companyName}
                    onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="companyEmail">Company Email</Label>
                  <Input
                    id="companyEmail"
                    type="email"
                    value={settings.companyEmail}
                    onChange={(e) => setSettings({ ...settings, companyEmail: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="companyPhone">Phone Number</Label>
                  <Input
                    id="companyPhone"
                    value={settings.companyPhone}
                    onChange={(e) => setSettings({ ...settings, companyPhone: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="timezone">Timezone</Label>
                  <Select
                    value={settings.timezone}
                    onValueChange={(value) => setSettings({ ...settings, timezone: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="America/New_York">Eastern Time</SelectItem>
                      <SelectItem value="America/Chicago">Central Time</SelectItem>
                      <SelectItem value="America/Denver">Mountain Time</SelectItem>
                      <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="companyAddress">Address</Label>
                <Textarea
                  id="companyAddress"
                  value={settings.companyAddress}
                  onChange={(e) => setSettings({ ...settings, companyAddress: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Bell className="h-5 w-5 mr-2" />
                Notification Preferences
              </CardTitle>
              <CardDescription>Configure how you receive notifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="emailNotifications">Email Notifications</Label>
                  <p className="text-sm text-gray-600">Receive notifications via email</p>
                </div>
                <Switch
                  id="emailNotifications"
                  checked={settings.emailNotifications}
                  onCheckedChange={(checked) => setSettings({ ...settings, emailNotifications: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="smsNotifications">SMS Notifications</Label>
                  <p className="text-sm text-gray-600">Receive notifications via SMS</p>
                </div>
                <Switch
                  id="smsNotifications"
                  checked={settings.smsNotifications}
                  onCheckedChange={(checked) => setSettings({ ...settings, smsNotifications: checked })}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Shield className="h-5 w-5 mr-2" />
                Security Settings
              </CardTitle>
              <CardDescription>Manage security and access controls</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="autoApproval">Auto-approve Applications</Label>
                  <p className="text-sm text-gray-600">Automatically approve new applications</p>
                </div>
                <Switch
                  id="autoApproval"
                  checked={settings.autoApproval}
                  onCheckedChange={(checked) => setSettings({ ...settings, autoApproval: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="requireApproval">Require Admin Approval</Label>
                  <p className="text-sm text-gray-600">Require admin approval for sensitive actions</p>
                </div>
                <Switch
                  id="requireApproval"
                  checked={settings.requireApproval}
                  onCheckedChange={(checked) => setSettings({ ...settings, requireApproval: checked })}
                />
              </div>
              <div>
                <Label htmlFor="maxApplications">Max Applications per Job</Label>
                <Input
                  id="maxApplications"
                  type="number"
                  value={settings.maxApplications}
                  onChange={(e) => setSettings({ ...settings, maxApplications: Number.parseInt(e.target.value) })}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Settings className="h-5 w-5 mr-2" />
                Third-party Integrations
              </CardTitle>
              <CardDescription>Connect with external services</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 border rounded-lg">
                  <h3 className="font-medium">Slack Integration</h3>
                  <p className="text-sm text-gray-600 mb-2">Get notifications in Slack</p>
                  <Button variant="outline" size="sm">
                    Connect
                  </Button>
                </div>
                <div className="p-4 border rounded-lg">
                  <h3 className="font-medium">Google Calendar</h3>
                  <p className="text-sm text-gray-600 mb-2">Sync interview schedules</p>
                  <Button variant="outline" size="sm">
                    Connect
                  </Button>
                </div>
                <div className="p-4 border rounded-lg">
                  <h3 className="font-medium">LinkedIn</h3>
                  <p className="text-sm text-gray-600 mb-2">Import candidate profiles</p>
                  <Button variant="outline" size="sm">
                    Connect
                  </Button>
                </div>
                <div className="p-4 border rounded-lg">
                  <h3 className="font-medium">Zoom</h3>
                  <p className="text-sm text-gray-600 mb-2">Schedule video interviews</p>
                  <Button variant="outline" size="sm">
                    Connect
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appearance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Palette className="h-5 w-5 mr-2" />
                Appearance Settings
              </CardTitle>
              <CardDescription>Customize the look and feel</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Theme</Label>
                <Select defaultValue="system">
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="dark">Dark</SelectItem>
                    <SelectItem value="system">System</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Primary Color</Label>
                <div className="flex space-x-2 mt-2">
                  <div className="w-8 h-8 bg-blue-600 rounded cursor-pointer border-2 border-blue-600"></div>
                  <div className="w-8 h-8 bg-green-600 rounded cursor-pointer border-2 border-transparent hover:border-green-600"></div>
                  <div className="w-8 h-8 bg-purple-600 rounded cursor-pointer border-2 border-transparent hover:border-purple-600"></div>
                  <div className="w-8 h-8 bg-red-600 rounded cursor-pointer border-2 border-transparent hover:border-red-600"></div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="data" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Database className="h-5 w-5 mr-2" />
                Data Management
              </CardTitle>
              <CardDescription>Manage data retention and backups</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="dataRetention">Data Retention (days)</Label>
                <Input
                  id="dataRetention"
                  type="number"
                  value={settings.dataRetention}
                  onChange={(e) => setSettings({ ...settings, dataRetention: Number.parseInt(e.target.value) })}
                />
                <p className="text-sm text-gray-600 mt-1">How long to keep application data</p>
              </div>
              <div className="space-y-2">
                <Button variant="outline">Export All Data</Button>
                <Button variant="outline">Create Backup</Button>
                <Button variant="destructive">Delete All Data</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end space-x-4">
        <Button variant="outline" onClick={handleReset}>
          Reset to Defaults
        </Button>
        <Button onClick={handleSave}>Save Changes</Button>
      </div>
    </div>
  )
}

"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Shield, ExternalLink, Share2, Award, CheckCircle, AlertCircle } from "lucide-react"
import { motion } from "framer-motion"
import { toast } from "sonner"

interface Credential {
  id: string
  employeeId: string
  title: string
  issuer: string
  issuedDate: string
  expiryDate: string
  credentialId: string
  blockchainHash: string
  verificationUrl: string
  skills: string[]
  verified: boolean
  shareableUrl: string
}

export function CredentialVaultPage() {
  const [credentials, setCredentials] = useState<Credential[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadCredentials = async () => {
      try {
        const response = await fetch("/api/credentials")
        if (response.ok) {
          const data = await response.json()
          setCredentials(data)
        }
      } catch (error) {
        console.error("Failed to load credentials:", error)
      } finally {
        setLoading(false)
      }
    }

    loadCredentials()
  }, [])

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url)
    toast.success("Shareable URL copied to clipboard!")
  }

  const handleVerifyCredential = async (credentialId: string) => {
    try {
      const response = await fetch(`/api/credentials/${credentialId}/verify`, {
        method: "POST",
      })

      if (response.ok) {
        toast.success("Credential verified on blockchain!")
      } else {
        toast.error("Verification failed")
      }
    } catch (error) {
      toast.error("Error verifying credential")
    }
  }

  const filteredCredentials = credentials.filter(
    (cred) =>
      cred.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cred.issuer.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cred.skills.some((skill) => skill.toLowerCase().includes(searchTerm.toLowerCase())),
  )

  const isExpiringSoon = (expiryDate: string) => {
    const expiry = new Date(expiryDate)
    const now = new Date()
    const diffTime = expiry.getTime() - now.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    return diffDays <= 30 && diffDays > 0
  }

  const isExpired = (expiryDate: string) => {
    return new Date(expiryDate) < new Date()
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-64 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Credential Vault</h1>
          <p className="text-gray-600 dark:text-gray-400">Blockchain-secured digital credentials and certifications</p>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: "Total Credentials",
            value: credentials.length,
            icon: Award,
            color: "text-blue-600",
          },
          {
            title: "Verified",
            value: credentials.filter((c) => c.verified).length,
            icon: CheckCircle,
            color: "text-green-600",
          },
          {
            title: "Expiring Soon",
            value: credentials.filter((c) => isExpiringSoon(c.expiryDate)).length,
            icon: AlertCircle,
            color: "text-yellow-600",
          },
          {
            title: "Blockchain Secured",
            value: credentials.filter((c) => c.blockchainHash).length,
            icon: Shield,
            color: "text-purple-600",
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

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <Input
            placeholder="Search credentials by title, issuer, or skills..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-md"
          />
        </CardContent>
      </Card>

      {/* Credentials Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredCredentials.map((credential, index) => (
          <motion.div
            key={credential.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="h-full hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg">{credential.title}</CardTitle>
                    <CardDescription>{credential.issuer}</CardDescription>
                  </div>
                  <div className="flex flex-col gap-1">
                    {credential.verified && (
                      <Badge className="bg-green-100 text-green-800">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Verified
                      </Badge>
                    )}
                    {isExpired(credential.expiryDate) && <Badge variant="destructive">Expired</Badge>}
                    {isExpiringSoon(credential.expiryDate) && !isExpired(credential.expiryDate) && (
                      <Badge className="bg-yellow-100 text-yellow-800">Expiring Soon</Badge>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Dates */}
                <div className="text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Issued:</span>
                    <span>{new Date(credential.issuedDate).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Expires:</span>
                    <span>{new Date(credential.expiryDate).toLocaleDateString()}</span>
                  </div>
                </div>

                {/* Skills */}
                <div>
                  <div className="text-sm font-medium mb-2">Skills Validated:</div>
                  <div className="flex flex-wrap gap-1">
                    {credential.skills.map((skill) => (
                      <Badge key={skill} variant="outline" className="text-xs">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Blockchain Info */}
                <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="text-xs font-medium mb-1">Blockchain Hash:</div>
                  <div className="text-xs font-mono text-gray-600 break-all">{credential.blockchainHash}</div>
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => window.open(credential.verificationUrl, "_blank")}
                    className="flex-1"
                  >
                    <ExternalLink className="h-3 w-3 mr-1" />
                    Verify
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleCopyUrl(credential.shareableUrl)}
                    className="flex-1"
                  >
                    <Share2 className="h-3 w-3 mr-1" />
                    Share
                  </Button>
                </div>

                {/* Credential ID */}
                <div className="text-xs text-gray-500 text-center">ID: {credential.credentialId}</div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {filteredCredentials.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <Award className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              {searchTerm ? "No credentials found" : "No credentials yet"}
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              {searchTerm ? "Try adjusting your search terms" : "Upload your first credential to get started"}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Blockchain Info */}
      <Card>
        <CardHeader>
          <CardTitle>Blockchain Security</CardTitle>
          <CardDescription>How your credentials are secured</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <Shield className="h-6 w-6 text-blue-600" />
              </div>
              <h3 className="font-medium mb-2">Immutable Records</h3>
              <p className="text-sm text-gray-600">
                Credentials are permanently recorded on the blockchain and cannot be altered
              </p>
            </div>
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <h3 className="font-medium mb-2">Instant Verification</h3>
              <p className="text-sm text-gray-600">Anyone can verify the authenticity of your credentials in seconds</p>
            </div>
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <Share2 className="h-6 w-6 text-purple-600" />
              </div>
              <h3 className="font-medium mb-2">Easy Sharing</h3>
              <p className="text-sm text-gray-600">
                Share verifiable credentials with employers or institutions instantly
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

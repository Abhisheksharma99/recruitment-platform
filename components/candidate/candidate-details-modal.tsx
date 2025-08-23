import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Edit,
  Save,
  X,
  Trash2,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  Calendar,
  Download,
  MessageSquare,
  ExternalLink,
  FileText,
  Clock,
  RefreshCw,
  AlertTriangle,
  Loader2,
  Eye
} from "lucide-react"
import { useAuth } from "../providers/auth-provider"
import { ResumePreviewModal } from "./resume-preview-modal"

interface Candidate {
  id: string
  name: string
  email: string
  phone: string
  location: string
  title: string
  experience: string
  skills: string[]
  education: string
  appliedJobs: string[]
  status: string
  // Removed rating field
  lastActive: string
  resumeUrl?: string
  linkedinUrl?: string
  githubUrl?: string
  portfolioUrl?: string
  profilePicture?: string
  summary: string
  availability: string
  salaryExpectation: string
  starred: boolean
  notes?: string
  interviewHistory?: InterviewRecord[]
  applicationHistory?: ApplicationRecord[]
}

interface InterviewRecord {
  id: string
  date: string
  type: string
  interviewer: string
  feedback: string
  jobTitle?: string
  // Removed rating field
  status: 'scheduled' | 'completed' | 'cancelled'
}

interface ApplicationRecord {
  id: string
  jobTitle: string
  appliedDate: string
  status: string
  stage: string
}

interface CandidateDetailsModalProps {
  candidate: Candidate | null
  isOpen: boolean
  onClose: () => void
  onUpdate: (candidate: Candidate) => void
  onDelete: (candidateId: string) => void
  onMessage: (candidate: Candidate) => void
}

interface DeletionOptions {
  candidateProfile: boolean
  applications: boolean
  interviewHistory: boolean
  notes: boolean
  documents: boolean
}

interface DeleteModalState {
  isOpen: boolean
  isDeleting: boolean
  progress: string
  options: DeletionOptions
}

const showToast = (message: string, type: 'success' | 'error' = 'success') => {
  console.log(`${type.toUpperCase()}: ${message}`)
}

export function CandidateDetailsModal({
  candidate,
  isOpen,
  onClose,
  onUpdate,
  onDelete,
  onMessage
}: CandidateDetailsModalProps) {
  const { user: currentUser } = useAuth()
  const [isEditing, setIsEditing] = useState(false)
  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    isOpen: false,
    isDeleting: false,
    progress: "",
    options: {
      candidateProfile: true,
      applications: true,
      interviewHistory: true,
      notes: true,
      documents: true
    }
  })
  const [editedCandidate, setEditedCandidate] = useState<Candidate | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [isResumePreviewOpen, setIsResumePreviewOpen] = useState(false)
  const [newSkill, setNewSkill] = useState('')

  useEffect(() => {
    if (candidate) {
      // Ensure all required fields exist with default values
      const safeCandidate = {
        ...candidate,
        phone: candidate.phone || '',
        location: candidate.location || 'Not specified',
        title: candidate.title || 'Position not specified',
        experience: candidate.experience || '0 years',
        skills: candidate.skills || [],
        education: candidate.education || 'Not specified',
        summary: candidate.summary || 'No summary available',
        availability: candidate.availability || 'Available',
        salaryExpectation: candidate.salaryExpectation || 'Negotiable',
        notes: candidate.notes || '',
        // Removed rating field
        starred: candidate.starred || false,
        appliedJobs: candidate.appliedJobs || [],
        interviewHistory: candidate.interviewHistory || [],
        applicationHistory: candidate.applicationHistory || []
      }
      setEditedCandidate(safeCandidate)
    }
  }, [candidate])

  if (!candidate || !editedCandidate) return null

  // Role-based permissions
  const canEdit = currentUser && ['admin', 'super_admin'].includes(currentUser.role)
  const canDelete = currentUser && ['admin', 'super_admin'].includes(currentUser.role)
  const canMessage = currentUser && ['admin', 'recruiter', 'super_admin'].includes(currentUser.role)

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const response = await fetch(`/api/candidates/${candidate.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(editedCandidate),
      })

      if (!response.ok) {
        throw new Error('Failed to update candidate')
      }

      const updatedCandidate = await response.json()
      onUpdate(updatedCandidate)
      setIsEditing(false)
      showToast('Candidate updated successfully!')
    } catch (error) {
      console.error('Failed to update candidate:', error)
      showToast('Failed to update candidate', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  const openDeleteModal = () => {
    setDeleteModal({
      isOpen: true,
      isDeleting: false,
      progress: "",
      options: {
        candidateProfile: true,
        applications: true,
        interviewHistory: true,
        notes: true,
        documents: true
      }
    })
  }

  const closeDeleteModal = () => {
    setDeleteModal({
      isOpen: false,
      isDeleting: false,
      progress: "",
      options: {
        candidateProfile: true,
        applications: true,
        interviewHistory: true,
        notes: true,
        documents: true
      }
    })
  }

  const updateDeletionOption = (option: keyof DeletionOptions, value: boolean) => {
    setDeleteModal(prev => ({
      ...prev,
      options: { ...prev.options, [option]: value }
    }))
  }

  const handleDelete = async () => {
    if (!candidate) return

    // Check if at least one option is selected
    const hasSelection = Object.values(deleteModal.options).some(Boolean)
    if (!hasSelection) {
      showToast('Please select at least one item to delete', 'error')
      return
    }

    setDeleteModal(prev => ({ ...prev, isDeleting: true, progress: "Initializing candidate deletion..." }))

    // Create dynamic progress messages based on selected options
    const progressMessages = ["Initializing candidate deletion..."]
    
    if (deleteModal.options.applications) progressMessages.push("Removing applications...")
    if (deleteModal.options.interviewHistory) progressMessages.push("Deleting interview records...")
    if (deleteModal.options.notes) progressMessages.push("Clearing notes...")
    if (deleteModal.options.documents) progressMessages.push("Removing documents...")
    if (deleteModal.options.candidateProfile) progressMessages.push("Deleting candidate profile...")
    
    progressMessages.push("Finalizing deletion...")

    let messageIndex = 0
    const progressInterval = setInterval(() => {
      if (messageIndex < progressMessages.length - 1) {
        messageIndex++
        setDeleteModal(prev => ({ ...prev, progress: progressMessages[messageIndex] }))
      }
    }, 800)

    try {
      const response = await fetch(`/api/candidates/${candidate.id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ options: deleteModal.options })
      })

      const data = await response.json()

      if (!response.ok) {
        const errorMessage = data.error || 'Failed to delete candidate'
        throw new Error(errorMessage)
      }

      clearInterval(progressInterval)
      setDeleteModal(prev => ({ ...prev, progress: "Deletion completed successfully!" }))
      
      setTimeout(() => {
        onDelete(candidate.id)
        onClose()
        closeDeleteModal()
        showToast(data.message || 'Candidate deleted successfully!')
      }, 1000)
    } catch (error) {
      clearInterval(progressInterval)
      console.error('Failed to delete candidate:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete candidate'
      setDeleteModal(prev => ({ ...prev, isDeleting: false, progress: "" }))
      showToast(errorMessage, 'error')
    }
  }

  const handleDownloadResume = async () => {
    if (!candidate.resumeUrl) {
      showToast('No resume available for download', 'error')
      return
    }

    setIsDownloading(true)
    try {
      // Use the new download API that handles direct downloads
      const filename = `${candidate.name.replace(/\s+/g, '_')}_resume.pdf`
      const downloadUrl = `/api/candidates/download-resume?url=${encodeURIComponent(candidate.resumeUrl)}&filename=${encodeURIComponent(filename)}`
      
      // Create a temporary link and click it to trigger download
      const a = document.createElement('a')
      a.href = downloadUrl
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      
      showToast('Resume download started!')
    } catch (error) {
      console.error('Download failed:', error)
      showToast('Failed to download resume', 'error')
    } finally {
      setIsDownloading(false)
    }
  }

  const handleViewResume = () => {
    if (!editedCandidate?.resumeUrl) {
      showToast('No resume available for preview', 'error')
      return
    }
    setIsResumePreviewOpen(true)
  }

  const handleAddSkill = () => {
    if (newSkill.trim() && !editedCandidate.skills.includes(newSkill.trim())) {
      setEditedCandidate({
        ...editedCandidate,
        skills: [...editedCandidate.skills, newSkill.trim()]
      })
      setNewSkill('')
    }
  }

  const handleRemoveSkill = (skillToRemove: string) => {
    setEditedCandidate({
      ...editedCandidate,
      skills: editedCandidate.skills.filter(skill => skill !== skillToRemove)
    })
  }

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "new": return "bg-blue-100 text-blue-800"
      case "active": case "applied": return "bg-green-100 text-green-800"
      case "interviewing": case "interview_scheduled": return "bg-yellow-100 text-yellow-800"
      case "offered": return "bg-purple-100 text-purple-800"
      case "hired": return "bg-emerald-100 text-emerald-800"
      case "rejected": return "bg-red-100 text-red-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Candidate Profile</span>
              <div className="flex items-center gap-2">
                {canEdit && (
                  <Button
                    variant={isEditing ? "default" : "outline"}
                    size="sm"
                    onClick={() => setIsEditing(!isEditing)}
                    disabled={isSaving}
                  >
                    {isEditing ? (
                      <>
                        <X className="h-4 w-4 mr-2" />
                        Cancel
                      </>
                    ) : (
                      <>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </>
                    )}
                  </Button>
                )}
                {isEditing && (
                  <Button onClick={handleSave} disabled={isSaving}>
                    {isSaving ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" />
                        Save
                      </>
                    )}
                  </Button>
                )}
              </div>
            </DialogTitle>
            <DialogDescription>
              {isEditing ? 'Edit candidate information' : 'View detailed candidate information'}
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="applications">Applications</TabsTrigger>
              <TabsTrigger value="interviews">Interviews</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              {/* Header Section */}
              <div className="flex items-start space-x-6">
                <Avatar className="h-24 w-24">
                  <AvatarImage src={editedCandidate.profilePicture || "/placeholder.svg"} />
                  <AvatarFallback className="text-lg">
                    {editedCandidate.name.split(" ").map((n) => n[0]).join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      {isEditing ? (
                        <Input
                          value={editedCandidate.name}
                          onChange={(e) => setEditedCandidate({...editedCandidate, name: e.target.value})}
                          className="text-2xl font-bold h-auto p-2 mb-2"
                        />
                      ) : (
                        <h2 className="text-2xl font-bold">{editedCandidate.name}</h2>
                      )}
                      {isEditing ? (
                        <Input
                          value={editedCandidate.title}
                          onChange={(e) => setEditedCandidate({...editedCandidate, title: e.target.value})}
                          className="text-lg text-gray-600 h-auto p-2"
                        />
                      ) : (
                        <p className="text-lg text-gray-600">{editedCandidate.title}</p>
                      )}
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge className={getStatusBadgeColor(editedCandidate.status)}>
                        {editedCandidate.status}
                      </Badge>
                    </div>
                  </div>

                  {/* Contact Information */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center text-sm">
                      <Mail className="h-4 w-4 mr-2 text-gray-500" />
                      {isEditing ? (
                        <Input
                          type="email"
                          value={editedCandidate.email}
                          onChange={(e) => setEditedCandidate({...editedCandidate, email: e.target.value})}
                          className="h-8"
                        />
                      ) : (
                        <a href={`mailto:${editedCandidate.email}`} className="text-blue-600 hover:underline">
                          {editedCandidate.email}
                        </a>
                      )}
                    </div>
                    <div className="flex items-center text-sm">
                      <Phone className="h-4 w-4 mr-2 text-gray-500" />
                      {isEditing ? (
                        <Input
                          value={editedCandidate.phone}
                          onChange={(e) => setEditedCandidate({...editedCandidate, phone: e.target.value})}
                          className="h-8"
                        />
                      ) : (
                        <a href={`tel:${editedCandidate.phone}`} className="text-blue-600 hover:underline">
                          {editedCandidate.phone}
                        </a>
                      )}
                    </div>
                    <div className="flex items-center text-sm">
                      <MapPin className="h-4 w-4 mr-2 text-gray-500" />
                      {isEditing ? (
                        <Input
                          value={editedCandidate.location}
                          onChange={(e) => setEditedCandidate({...editedCandidate, location: e.target.value})}
                          className="h-8"
                        />
                      ) : (
                        <span>{editedCandidate.location}</span>
                      )}
                    </div>
                    <div className="flex items-center text-sm">
                      <Briefcase className="h-4 w-4 mr-2 text-gray-500" />
                      {isEditing ? (
                        <Input
                          value={editedCandidate.experience}
                          onChange={(e) => setEditedCandidate({...editedCandidate, experience: e.target.value})}
                          className="h-8"
                        />
                      ) : (
                        <span>{editedCandidate.experience} experience</span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-2">
                    {canMessage && (
                      <Button onClick={() => onMessage(candidate)} variant="outline" size="sm">
                        <MessageSquare className="h-4 w-4 mr-2" />
                        Message
                      </Button>
                    )}
                    <Button
                      onClick={() => window.open(`mailto:${editedCandidate.email}`, '_blank')}
                      variant="outline"
                      size="sm"
                    >
                      <Mail className="h-4 w-4 mr-2" />
                      Email
                    </Button>
                    {editedCandidate.resumeUrl && (
                      <>
                        <Button
                          onClick={handleViewResume}
                          variant="outline"
                          size="sm"
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          View Resume
                        </Button>
                        <Button
                          onClick={handleDownloadResume}
                          variant="outline"
                          size="sm"
                          disabled={isDownloading}
                        >
                          {isDownloading ? (
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4 mr-2" />
                          )}
                          Download
                        </Button>
                      </>
                    )}
                    {editedCandidate.linkedinUrl && (
                      <Button
                        onClick={() => window.open(editedCandidate.linkedinUrl, '_blank')}
                        variant="outline"
                        size="sm"
                      >
                        <ExternalLink className="h-4 w-4 mr-2" />
                        LinkedIn
                      </Button>
                    )}
                    {editedCandidate.githubUrl && (
                      <Button
                        onClick={() => window.open(editedCandidate.githubUrl, '_blank')}
                        variant="outline"
                        size="sm"
                      >
                        <ExternalLink className="h-4 w-4 mr-2" />
                        GitHub
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Summary */}
              <div>
                <Label className="text-base font-semibold mb-2 block">Summary</Label>
                {isEditing ? (
                  <Textarea
                    value={editedCandidate.summary}
                    onChange={(e) => setEditedCandidate({...editedCandidate, summary: e.target.value})}
                    rows={3}
                    className="w-full"
                  />
                ) : (
                  <p className="text-gray-600 bg-gray-50 dark:bg-gray-800 p-3 rounded-md">
                    {editedCandidate.summary}
                  </p>
                )}
              </div>

              {/* Skills */}
              <div>
                <Label className="text-base font-semibold mb-2 block">Skills</Label>
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <Input
                        value={newSkill}
                        onChange={(e) => setNewSkill(e.target.value)}
                        placeholder="Add a skill"
                        onKeyDown={(e) => e.key === 'Enter' && handleAddSkill()}
                      />
                      <Button onClick={handleAddSkill} size="sm">
                        Add
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {editedCandidate.skills.map((skill, index) => (
                        <Badge key={index} variant="secondary" className="flex items-center gap-1">
                          {skill}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-4 w-4 p-0 hover:bg-transparent"
                            onClick={() => handleRemoveSkill(skill)}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {editedCandidate.skills.map((skill, index) => (
                      <Badge key={index} variant="secondary">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Additional Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label className="text-base font-semibold mb-2 block">Education</Label>
                  {isEditing ? (
                    <Textarea
                      value={editedCandidate.education}
                      onChange={(e) => setEditedCandidate({...editedCandidate, education: e.target.value})}
                      rows={2}
                    />
                  ) : (
                    <p className="text-gray-600 bg-gray-50 dark:bg-gray-800 p-3 rounded-md">
                      {editedCandidate.education}
                    </p>
                  )}
                </div>

                <div>
                  <Label className="text-base font-semibold mb-2 block">Availability</Label>
                  {isEditing ? (
                    <Input
                      value={editedCandidate.availability}
                      onChange={(e) => setEditedCandidate({...editedCandidate, availability: e.target.value})}
                    />
                  ) : (
                    <p className="text-gray-600 bg-gray-50 dark:bg-gray-800 p-3 rounded-md">
                      {editedCandidate.availability}
                    </p>
                  )}
                </div>

                <div>
                  <Label className="text-base font-semibold mb-2 block">Salary Expectation</Label>
                  {isEditing ? (
                    <Input
                      value={editedCandidate.salaryExpectation}
                      onChange={(e) => setEditedCandidate({...editedCandidate, salaryExpectation: e.target.value})}
                    />
                  ) : (
                    <p className="text-gray-600 bg-gray-50 dark:bg-gray-800 p-3 rounded-md">
                      {editedCandidate.salaryExpectation}
                    </p>
                  )}
                </div>

                {/* Removed rating section completely */}
              </div>

              {/* Notes */}
              <div>
                <Label className="text-base font-semibold mb-2 block">Notes</Label>
                {isEditing ? (
                  <Textarea
                    value={editedCandidate.notes || ''}
                    onChange={(e) => setEditedCandidate({...editedCandidate, notes: e.target.value})}
                    rows={3}
                    placeholder="Add notes about this candidate..."
                  />
                ) : (
                  <p className="text-gray-600 bg-gray-50 dark:bg-gray-800 p-3 rounded-md">
                    {editedCandidate.notes || 'No notes available'}
                  </p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="applications" className="space-y-4">
              {editedCandidate.applicationHistory && editedCandidate.applicationHistory.length > 0 ? (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Application History</h3>
                  {editedCandidate.applicationHistory.map((app) => (
                    <div key={app.id} className="border rounded-lg p-4 bg-gray-50 dark:bg-gray-800">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-medium text-gray-900 dark:text-white">{app.jobTitle}</h4>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Applied: {formatDate(app.appliedDate)}
                          </p>
                          <Badge className={getStatusBadgeColor(app.status)} variant="secondary">
                            {app.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 mx-auto text-gray-400" />
                  <h3 className="mt-4 text-lg font-medium">No Applications Yet</h3>
                  <p className="text-gray-600">This candidate hasn't applied to any positions yet.</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="interviews" className="space-y-4">
              {editedCandidate.interviewHistory && editedCandidate.interviewHistory.length > 0 ? (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Interview History</h3>
                  {editedCandidate.interviewHistory.map((interview) => (
                    <div key={interview.id} className="border rounded-lg p-4 bg-gray-50 dark:bg-gray-800">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900 dark:text-white">{interview.type}</h4>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            {interview.jobTitle && `Position: ${interview.jobTitle}`}
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Date: {formatDate(interview.date)}
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Interviewer: {interview.interviewer}
                          </p>
                          {interview.feedback && (
                            <p className="text-sm text-gray-700 dark:text-gray-300 mt-2">
                              <strong>Feedback:</strong> {interview.feedback}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col items-end">
                          <Badge className={getStatusBadgeColor(interview.status)} variant="secondary">
                            {interview.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 mx-auto text-gray-400" />
                  <h3 className="mt-4 text-lg font-medium">No Interviews Yet</h3>
                  <p className="text-gray-600">This candidate hasn't had any interviews scheduled yet.</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="activity" className="space-y-4">
              <div className="text-center py-8">
                <Clock className="h-12 w-12 mx-auto text-gray-400" />
                <h3 className="mt-4 text-lg font-medium">Activity Timeline</h3>
                <p className="text-gray-600">This feature will show the candidate's activity timeline and interactions.</p>
              </div>
            </TabsContent>
          </Tabs>
          
          {/* Footer with action buttons */}
          {!isEditing && (
            <DialogFooter className="flex justify-between space-x-2 pt-6 border-t">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              <div className="flex space-x-2">
                {canDelete && (
                  <Button
                    variant="destructive"
                    onClick={openDeleteModal}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete Candidate
                  </Button>
                )}
              </div>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={deleteModal.isOpen} onOpenChange={closeDeleteModal}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center text-red-600">
              <AlertTriangle className="h-5 w-5 mr-2" />
              Delete Candidate Data
            </DialogTitle>
            <DialogDescription className="text-left">
              {deleteModal.isDeleting 
                ? `Processing deletion... ${deleteModal.progress}`
                : `Select which data to delete for ${candidate?.name || 'this candidate'}`
              }
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            {deleteModal.isDeleting ? (
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                  <span>Processing deletion...</span>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="text-sm text-gray-700">{deleteModal.progress}</div>
                </div>
                <div className="text-xs text-gray-500">
                  Please wait while we process your selection.
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <div className="text-sm text-blue-800 font-medium">Choose what to delete:</div>
                  <div className="text-sm text-blue-700 mt-1">
                    Select the candidate data components you want to permanently remove.
                  </div>
                </div>

                <div className="space-y-3 max-h-80 overflow-y-auto">
                  <div className="space-y-3">
                    <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                      <Checkbox
                        id="candidateProfile"
                        checked={deleteModal.options.candidateProfile}
                        onCheckedChange={(checked) => updateDeletionOption('candidateProfile', !!checked)}
                      />
                      <div className="flex-1">
                        <Label htmlFor="candidateProfile" className="text-sm font-medium cursor-pointer">
                          Candidate Profile
                        </Label>
                        <div className="text-xs text-gray-600">
                          Basic information, contact details, skills, and summary
                        </div>
                      </div>
                    </div>

                    {candidate?.applicationHistory && candidate.applicationHistory.length > 0 && (
                      <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                        <Checkbox
                          id="applications"
                          checked={deleteModal.options.applications}
                          onCheckedChange={(checked) => updateDeletionOption('applications', !!checked)}
                        />
                        <div className="flex-1">
                          <Label htmlFor="applications" className="text-sm font-medium cursor-pointer">
                            Application History
                          </Label>
                          <div className="text-xs text-gray-600">
                            {candidate.applicationHistory.length} application records
                          </div>
                        </div>
                      </div>
                    )}

                    {candidate?.interviewHistory && candidate.interviewHistory.length > 0 && (
                      <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                        <Checkbox
                          id="interviewHistory"
                          checked={deleteModal.options.interviewHistory}
                          onCheckedChange={(checked) => updateDeletionOption('interviewHistory', !!checked)}
                        />
                        <div className="flex-1">
                          <Label htmlFor="interviewHistory" className="text-sm font-medium cursor-pointer">
                            Interview History
                          </Label>
                          <div className="text-xs text-gray-600">
                            {candidate.interviewHistory.length} interview records
                          </div>
                        </div>
                      </div>
                    )}

                    {candidate?.notes && (
                      <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                        <Checkbox
                          id="notes"
                          checked={deleteModal.options.notes}
                          onCheckedChange={(checked) => updateDeletionOption('notes', !!checked)}
                        />
                        <div className="flex-1">
                          <Label htmlFor="notes" className="text-sm font-medium cursor-pointer">
                            Notes
                          </Label>
                          <div className="text-xs text-gray-600">
                            Internal notes and comments
                          </div>
                        </div>
                      </div>
                    )}

                    {candidate?.resumeUrl && (
                      <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                        <Checkbox
                          id="documents"
                          checked={deleteModal.options.documents}
                          onCheckedChange={(checked) => updateDeletionOption('documents', !!checked)}
                        />
                        <div className="flex-1">
                          <Label htmlFor="documents" className="text-sm font-medium cursor-pointer">
                            Documents & Files
                          </Label>
                          <div className="text-xs text-gray-600">
                            Resume and uploaded documents
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {Object.values(deleteModal.options).some(Boolean) && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <div className="text-sm text-yellow-800 font-medium">⚠️ Warning</div>
                    <div className="text-sm text-yellow-700 mt-1">
                      Selected data will be permanently deleted and cannot be recovered.
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          {!deleteModal.isDeleting && (
            <DialogFooter className="flex space-x-2">
              <Button variant="outline" onClick={closeDeleteModal}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={!Object.values(deleteModal.options).some(Boolean)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Selected Items
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* Resume Preview Modal */}
      {editedCandidate?.resumeUrl && (
        <ResumePreviewModal
          isOpen={isResumePreviewOpen}
          onClose={() => setIsResumePreviewOpen(false)}
          resumeUrl={editedCandidate.resumeUrl}
          candidateName={editedCandidate.name}
          onDownload={handleDownloadResume}
        />
      )}
    </>
  )
}
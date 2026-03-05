import { useState, useEffect } from "react"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalFooter
} from "@/components/ui/responsive-modal"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import {
  Calendar,
  MapPin,
  Briefcase,
  Clock,
  User,
  FileText,
  MessageSquare,
  Save,
  Archive,
  X,
  CheckCircle,
  AlertTriangle
} from "lucide-react"

interface ApplicationRecord {
  id: string
  jobId?: string
  jobTitle: string
  appliedDate: string
  status: string
  stage: string
  notes?: string
  jobDescription?: string
  location?: string
  department?: string
  salary?: string
}

interface ApplicationDetailsModalProps {
  application: ApplicationRecord | null
  isOpen: boolean
  onClose: () => void
  onUpdate: (applicationId: string, updates: Partial<ApplicationRecord>) => Promise<void>
  candidateName?: string
}

const statusOptions = [
  { value: "applied", label: "Applied", color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
  { value: "screening", label: "Screening", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200" },
  { value: "interview", label: "Interview", color: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
  { value: "offer", label: "Offer", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
  { value: "rejected", label: "Rejected", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
  { value: "hired", label: "Hired", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
  { value: "archived", label: "Archived", color: "bg-muted text-foreground dark:bg-card " }
]

export function ApplicationDetailsModal({
  application,
  isOpen,
  onClose,
  onUpdate,
  candidateName
}: ApplicationDetailsModalProps) {
  const [editedStatus, setEditedStatus] = useState(application?.status || "")
  const [editedStage, setEditedStage] = useState(application?.stage || "")
  const [notes, setNotes] = useState(application?.notes || "")
  const [isUpdating, setIsUpdating] = useState(false)
  const [detailedApplication, setDetailedApplication] = useState<any>(null)
  const [isLoadingDetails, setIsLoadingDetails] = useState(false)

  // Fetch detailed application data when modal opens
  useEffect(() => {
    if (isOpen && application?.id) {
      fetchApplicationDetails(application.id)
    }
  }, [isOpen, application?.id])

  // Reset form when application changes
  useEffect(() => {
    if (application) {
      setEditedStatus(application.status)
      setEditedStage(application.stage)
      setNotes(application.notes || "")
    }
  }, [application])

  const fetchApplicationDetails = async (applicationId: string) => {
    setIsLoadingDetails(true)
    try {
      const response = await fetch(`/api/applications/${applicationId}`)
      if (response.ok) {
        const data = await response.json()
        setDetailedApplication(data.application)
      } else {
        console.error('Failed to fetch application details')
      }
    } catch (error) {
      console.error('Error fetching application details:', error)
    } finally {
      setIsLoadingDetails(false)
    }
  }

  if (!application) return null

  const handleUpdate = async () => {
    setIsUpdating(true)
    try {
      await onUpdate(application.id, {
        status: editedStatus,
        stage: editedStage,
        notes: notes
      })
      onClose()
    } catch (error) {
      console.error('Failed to update application:', error)
    } finally {
      setIsUpdating(false)
    }
  }

  const getStatusBadgeColor = (status: string) => {
    const statusOption = statusOptions.find(opt => opt.value === status)
    return statusOption?.color || "bg-muted text-foreground"
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  return (
    <ResponsiveModal open={isOpen} onOpenChange={onClose}>
 <ResponsiveModalContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <ResponsiveModalHeader>
 <ResponsiveModalTitle className="flex items-center gap-2">
 <Briefcase className="h-5 w-5" />
            Application Details
          </ResponsiveModalTitle>
        </ResponsiveModalHeader>

 <div className="space-y-6">
          {/* Application Header */}
 <div className="border-b pb-4">
 <div className="flex items-start justify-between">
              <div>
 <h3 className="text-xl font-semibold text-foreground">
                  {application.jobTitle}
                </h3>
 <p className="text-muted-foreground mt-1">
                  Application by {candidateName || 'Unknown Candidate'}
                </p>
              </div>
 <Badge className={getStatusBadgeColor(application.status)}>
                {application.status}
              </Badge>
            </div>
          </div>

          {/* Application Details */}
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <div className="space-y-3">
 <div className="flex items-center gap-2">
 <Calendar className="h-4 w-4 text-muted-foreground" />
 <span className="text-sm font-medium">Applied Date:</span>
 <span className="text-sm text-muted-foreground">
                  {formatDate(application.appliedDate)}
                </span>
              </div>

              {(detailedApplication?.job_location || application.location) && (
 <div className="flex items-center gap-2">
 <MapPin className="h-4 w-4 text-muted-foreground" />
 <span className="text-sm font-medium">Location:</span>
 <span className="text-sm text-muted-foreground">
                    {detailedApplication?.job_location || application.location}
                  </span>
                </div>
              )}

              {(detailedApplication?.job_department || application.department) && (
 <div className="flex items-center gap-2">
 <User className="h-4 w-4 text-muted-foreground" />
 <span className="text-sm font-medium">Department:</span>
 <span className="text-sm text-muted-foreground">
                    {detailedApplication?.job_department || application.department}
                  </span>
                </div>
              )}
            </div>

 <div className="space-y-3">
 <div className="flex items-center gap-2">
 <Clock className="h-4 w-4 text-muted-foreground" />
 <span className="text-sm font-medium">Current Stage:</span>
 <Badge variant="outline" className="text-xs">
                  {application.stage}
                </Badge>
              </div>

              {(detailedApplication?.job_salary || application.salary) && (
 <div className="flex items-center gap-2">
 <FileText className="h-4 w-4 text-muted-foreground" />
 <span className="text-sm font-medium">Salary:</span>
 <span className="text-sm text-muted-foreground">
                    {detailedApplication?.job_salary || application.salary}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Job Description */}
          {(detailedApplication?.job_description || application.jobDescription) && (
 <div className="space-y-2">
 <Label className="text-sm font-medium flex items-center gap-2">
 <FileText className="h-4 w-4" />
                Job Description
              </Label>
 <div className="p-3 bg-muted rounded-lg max-h-40 overflow-y-auto">
 <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {detailedApplication?.job_description || application.jobDescription}
                </p>
              </div>
            </div>
          )}

          {/* Loading State */}
          {isLoadingDetails && (
 <div className="flex items-center justify-center py-4">
 <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
 <span className="ml-2 text-sm text-muted-foreground">Loading details...</span>
            </div>
          )}

          {/* Status Management */}
 <div className="space-y-4">
 <h4 className="font-medium text-foreground">Update Application Status</h4>

 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select value={editedStatus} onValueChange={setEditedStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
 <div className="flex items-center gap-2">
 {option.value === 'hired' && <CheckCircle className="h-4 w-4 text-green-500" />}
 {option.value === 'rejected' && <X className="h-4 w-4 text-red-500" />}
 {option.value === 'archived' && <Archive className="h-4 w-4 text-muted-foreground" />}
 {!['hired', 'rejected', 'archived'].includes(option.value) && <Clock className="h-4 w-4 text-blue-500" />}
                          {option.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

 <div className="space-y-2">
                <Label htmlFor="stage">Pipeline Stage</Label>
                <Select value={editedStage} onValueChange={setEditedStage}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select stage" />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

 <div className="space-y-2">
 <Label htmlFor="notes" className="flex items-center gap-2">
 <MessageSquare className="h-4 w-4" />
                Notes & Comments
              </Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add notes about this application, interview feedback, or next steps..."
 className="min-h-[100px]"
              />
            </div>
          </div>

          {/* Quick Actions */}
 <div className="flex gap-2 p-3 bg-muted rounded-lg">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditedStatus('rejected')
                setEditedStage('rejected')
              }}
 className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
            >
 <X className="h-4 w-4 mr-1" />
              Reject
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditedStatus('interview')
                setEditedStage('interview')
              }}
 className="text-purple-600 hover:text-purple-700 hover:bg-purple-50 dark:hover:bg-purple-900/20"
            >
 <User className="h-4 w-4 mr-1" />
              Schedule Interview
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditedStatus('offer')
                setEditedStage('offer')
              }}
 className="text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900/20"
            >
 <CheckCircle className="h-4 w-4 mr-1" />
              Make Offer
            </Button>
          </div>
        </div>

        <ResponsiveModalFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleUpdate}
            disabled={isUpdating}
 className="bg-primary hover:bg-primary/90"
          >
            {isUpdating ? (
              <>
 <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Updating...
              </>
            ) : (
              <>
 <Save className="h-4 w-4 mr-2" />
                Update Application
              </>
            )}
          </Button>
        </ResponsiveModalFooter>
      </ResponsiveModalContent>
    </ResponsiveModal>
  )
}
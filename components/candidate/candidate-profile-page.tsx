"use client"

import { SelectItem } from "@/components/ui/select"

import { SelectContent } from "@/components/ui/select"

import { SelectValue } from "@/components/ui/select"

import { SelectTrigger } from "@/components/ui/select"

import { Select } from "@/components/ui/select"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FileUpload } from "@/components/ui/file-upload"
import { Switch } from "@/components/ui/switch"
import { User, Mail, Phone, MapPin, Briefcase, Calendar, FileText, Award, Plus, Trash2, Edit } from "lucide-react"
import { toast } from "sonner"

interface Skill {
  id: string
  name: string
  level: "beginner" | "intermediate" | "advanced" | "expert"
}

interface Experience {
  id: string
  title: string
  company: string
  location: string
  startDate: string
  endDate?: string
  current: boolean
  description: string
}

interface Education {
  id: string
  degree: string
  institution: string
  location: string
  startDate: string
  endDate?: string
  current: boolean
  description?: string
}

interface Certificate {
  id: string
  name: string
  issuer: string
  date: string
  expires?: string
  credentialId?: string
  url?: string
}

export function CandidateProfilePage() {
  const [profile, setProfile] = useState({
    firstName: "John",
    lastName: "Doe",
    email: "john.doe@example.com",
    phone: "+1 (555) 123-4567",
    location: "San Francisco, CA",
    title: "Senior Frontend Developer",
    summary:
      "Experienced frontend developer with 7+ years of experience building responsive web applications using React, TypeScript, and modern web technologies.",
    skills: [
      { id: "1", name: "React", level: "expert" },
      { id: "2", name: "TypeScript", level: "advanced" },
      { id: "3", name: "JavaScript", level: "expert" },
      { id: "4", name: "HTML/CSS", level: "advanced" },
      { id: "5", name: "Node.js", level: "intermediate" },
      { id: "6", name: "GraphQL", level: "intermediate" },
      { id: "7", name: "Redux", level: "advanced" },
      { id: "8", name: "Jest", level: "intermediate" },
    ] as Skill[],
    experience: [
      {
        id: "1",
        title: "Senior Frontend Developer",
        company: "Tech Solutions Inc.",
        location: "San Francisco, CA",
        startDate: "2021-03-01",
        current: true,
        description:
          "Lead frontend development for multiple projects using React, TypeScript, and GraphQL. Implemented CI/CD pipelines and improved performance by 40%.",
      },
      {
        id: "2",
        title: "Frontend Developer",
        company: "Web Innovations",
        location: "Seattle, WA",
        startDate: "2018-06-01",
        endDate: "2021-02-28",
        current: false,
        description:
          "Developed responsive web applications using React and Redux. Collaborated with UX designers to implement user-friendly interfaces.",
      },
      {
        id: "3",
        title: "Junior Web Developer",
        company: "Digital Creations",
        location: "Portland, OR",
        startDate: "2016-09-01",
        endDate: "2018-05-31",
        current: false,
        description:
          "Built and maintained websites using JavaScript, HTML, and CSS. Assisted in the migration from legacy systems to modern frameworks.",
      },
    ] as Experience[],
    education: [
      {
        id: "1",
        degree: "M.S. Computer Science",
        institution: "Stanford University",
        location: "Stanford, CA",
        startDate: "2014-09-01",
        endDate: "2016-06-30",
        current: false,
        description: "Focus on Human-Computer Interaction and Web Technologies",
      },
      {
        id: "2",
        degree: "B.S. Computer Science",
        institution: "University of Washington",
        location: "Seattle, WA",
        startDate: "2010-09-01",
        endDate: "2014-06-30",
        current: false,
      },
    ] as Education[],
    certificates: [
      {
        id: "1",
        name: "AWS Certified Developer - Associate",
        issuer: "Amazon Web Services",
        date: "2022-05-15",
        expires: "2025-05-15",
        credentialId: "AWS-DEV-12345",
        url: "https://aws.amazon.com/verification",
      },
      {
        id: "2",
        name: "React Advanced Certification",
        issuer: "React Training",
        date: "2021-03-10",
        credentialId: "REACT-ADV-67890",
      },
    ] as Certificate[],
    isPublic: true,
    openToWork: true,
    remoteOnly: false,
    salaryExpectation: "$120,000 - $150,000",
    preferredLocations: ["San Francisco, CA", "Seattle, WA", "Remote"],
  })

  const [isEditing, setIsEditing] = useState(false)

  const handleSaveProfile = () => {
    // In a real app, this would save to the backend
    toast.success("Profile updated successfully")
    setIsEditing(false)
  }

  const getSkillLevelColor = (level: string) => {
    switch (level) {
      case "beginner":
        return "bg-blue-100 text-blue-800"
      case "intermediate":
        return "bg-yellow-100 text-yellow-800"
      case "advanced":
        return "bg-green-100 text-green-800"
      case "expert":
        return "bg-purple-100 text-purple-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">My Profile</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage your professional profile and resume</p>
        </div>
        <div className="flex space-x-3">
          {isEditing ? (
            <>
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button onClick={handleSaveProfile}>Save Changes</Button>
            </>
          ) : (
            <Button onClick={() => setIsEditing(true)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="resume">Resume</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6 mt-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>Your personal and contact information</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col md:flex-row gap-6">
                <div className="flex flex-col items-center space-y-4">
                  <Avatar className="h-32 w-32">
                    <AvatarImage src="/placeholder.svg" />
                    <AvatarFallback>JD</AvatarFallback>
                  </Avatar>
                  {isEditing && (
                    <Button variant="outline" size="sm">
                      Change Photo
                    </Button>
                  )}
                </div>
                <div className="flex-1 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium">First Name</label>
                      {isEditing ? (
                        <Input
                          value={profile.firstName}
                          onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                        />
                      ) : (
                        <div className="flex items-center mt-1">
                          <User className="h-4 w-4 text-gray-500 mr-2" />
                          <span>{profile.firstName}</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-sm font-medium">Last Name</label>
                      {isEditing ? (
                        <Input
                          value={profile.lastName}
                          onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                        />
                      ) : (
                        <div className="flex items-center mt-1">
                          <User className="h-4 w-4 text-gray-500 mr-2" />
                          <span>{profile.lastName}</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-sm font-medium">Email</label>
                      {isEditing ? (
                        <Input
                          type="email"
                          value={profile.email}
                          onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                        />
                      ) : (
                        <div className="flex items-center mt-1">
                          <Mail className="h-4 w-4 text-gray-500 mr-2" />
                          <span>{profile.email}</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-sm font-medium">Phone</label>
                      {isEditing ? (
                        <Input
                          value={profile.phone}
                          onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                        />
                      ) : (
                        <div className="flex items-center mt-1">
                          <Phone className="h-4 w-4 text-gray-500 mr-2" />
                          <span>{profile.phone}</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-sm font-medium">Location</label>
                      {isEditing ? (
                        <Input
                          value={profile.location}
                          onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                        />
                      ) : (
                        <div className="flex items-center mt-1">
                          <MapPin className="h-4 w-4 text-gray-500 mr-2" />
                          <span>{profile.location}</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-sm font-medium">Professional Title</label>
                      {isEditing ? (
                        <Input
                          value={profile.title}
                          onChange={(e) => setProfile({ ...profile, title: e.target.value })}
                        />
                      ) : (
                        <div className="flex items-center mt-1">
                          <Briefcase className="h-4 w-4 text-gray-500 mr-2" />
                          <span>{profile.title}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Professional Summary</label>
                    {isEditing ? (
                      <Textarea
                        value={profile.summary}
                        onChange={(e) => setProfile({ ...profile, summary: e.target.value })}
                        rows={4}
                      />
                    ) : (
                      <p className="mt-1 text-gray-600">{profile.summary}</p>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Skills */}
          <Card>
            <CardHeader>
              <CardTitle>Skills</CardTitle>
              <CardDescription>Your professional skills and expertise</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {isEditing && (
                  <div className="flex items-center space-x-2">
                    <Input placeholder="Add a new skill" className="max-w-xs" />
                    <Select>
                      <SelectTrigger className="w-40">
                        <SelectValue placeholder="Level" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="beginner">Beginner</SelectItem>
                        <SelectItem value="intermediate">Intermediate</SelectItem>
                        <SelectItem value="advanced">Advanced</SelectItem>
                        <SelectItem value="expert">Expert</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button size="sm">
                      <Plus className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {profile.skills.map((skill) => (
                    <div key={skill.id} className="flex items-center">
                      <Badge className={getSkillLevelColor(skill.level)}>
                        {skill.name}
                        {isEditing && (
                          <button
                            className="ml-2 text-gray-500 hover:text-gray-700"
                            onClick={() => {
                              // Remove skill logic
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Experience */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Work Experience</CardTitle>
                  <CardDescription>Your professional work history</CardDescription>
                </div>
                {isEditing && (
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    Add Experience
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {profile.experience.map((exp) => (
                  <div key={exp.id} className="border-b pb-6 last:border-0 last:pb-0">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-medium text-lg">{exp.title}</h3>
                        <p className="text-gray-600">{exp.company}</p>
                        <div className="flex items-center text-sm text-gray-500 mt-1">
                          <MapPin className="h-3 w-3 mr-1" />
                          <span>{exp.location}</span>
                          <span className="mx-2">•</span>
                          <Calendar className="h-3 w-3 mr-1" />
                          <span>
                            {new Date(exp.startDate).toLocaleDateString(undefined, {
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            -{" "}
                            {exp.current
                              ? "Present"
                              : new Date(exp.endDate!).toLocaleDateString(undefined, {
                                  month: "short",
                                  year: "numeric",
                                })}
                          </span>
                        </div>
                      </div>
                      {isEditing && (
                        <div className="flex space-x-2">
                          <Button variant="ghost" size="icon">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                    <p className="mt-3 text-gray-600">{exp.description}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Education */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Education</CardTitle>
                  <CardDescription>Your academic background</CardDescription>
                </div>
                {isEditing && (
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    Add Education
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {profile.education.map((edu) => (
                  <div key={edu.id} className="border-b pb-6 last:border-0 last:pb-0">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-medium text-lg">{edu.degree}</h3>
                        <p className="text-gray-600">{edu.institution}</p>
                        <div className="flex items-center text-sm text-gray-500 mt-1">
                          <MapPin className="h-3 w-3 mr-1" />
                          <span>{edu.location}</span>
                          <span className="mx-2">•</span>
                          <Calendar className="h-3 w-3 mr-1" />
                          <span>
                            {new Date(edu.startDate).toLocaleDateString(undefined, {
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            -{" "}
                            {edu.current
                              ? "Present"
                              : new Date(edu.endDate!).toLocaleDateString(undefined, {
                                  month: "short",
                                  year: "numeric",
                                })}
                          </span>
                        </div>
                      </div>
                      {isEditing && (
                        <div className="flex space-x-2">
                          <Button variant="ghost" size="icon">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                    {edu.description && <p className="mt-3 text-gray-600">{edu.description}</p>}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Certifications */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Certifications</CardTitle>
                  <CardDescription>Your professional certifications and credentials</CardDescription>
                </div>
                {isEditing && (
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    Add Certification
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {profile.certificates.map((cert) => (
                  <div key={cert.id} className="border-b pb-6 last:border-0 last:pb-0">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-medium text-lg">{cert.name}</h3>
                        <p className="text-gray-600">{cert.issuer}</p>
                        <div className="flex items-center text-sm text-gray-500 mt-1">
                          <Award className="h-3 w-3 mr-1" />
                          <span>Issued {new Date(cert.date).toLocaleDateString()}</span>
                          {cert.expires && (
                            <>
                              <span className="mx-2">•</span>
                              <span>Expires {new Date(cert.expires).toLocaleDateString()}</span>
                            </>
                          )}
                        </div>
                        {cert.credentialId && (
                          <div className="text-sm text-gray-500 mt-1">Credential ID: {cert.credentialId}</div>
                        )}
                      </div>
                      {isEditing && (
                        <div className="flex space-x-2">
                          <Button variant="ghost" size="icon">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="resume" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Resume Management</CardTitle>
              <CardDescription>Upload and manage your resume documents</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center">
                    <FileText className="h-8 w-8 text-blue-600 mr-4" />
                    <div>
                      <h3 className="font-medium">John_Doe_Resume.pdf</h3>
                      <p className="text-sm text-gray-600">Uploaded on Jan 15, 2024</p>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <Button variant="outline" size="sm">
                      Download
                    </Button>
                    <Button variant="outline" size="sm">
                      Replace
                    </Button>
                    <Button variant="ghost" size="icon">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <FileUpload
                  label="Upload a new resume"
                  description="Accepted formats: PDF, DOCX, RTF (Max 5MB)"
                  accept=".pdf,.docx,.rtf"
                  maxSize={5 * 1024 * 1024}
                  onUpload={(file) => {
                    toast.success(`Resume ${file.name} uploaded successfully`)
                  }}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="preferences" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Job Preferences</CardTitle>
              <CardDescription>Set your job search preferences and availability</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium">Open to Work</h3>
                  <p className="text-sm text-gray-600">Let recruiters know you're actively looking for opportunities</p>
                </div>
                <Switch
                  checked={profile.openToWork}
                  onCheckedChange={(checked) => setProfile({ ...profile, openToWork: checked })}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium">Remote Only</h3>
                  <p className="text-sm text-gray-600">Only show remote job opportunities</p>
                </div>
                <Switch
                  checked={profile.remoteOnly}
                  onCheckedChange={(checked) => setProfile({ ...profile, remoteOnly: checked })}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium">Public Profile</h3>
                  <p className="text-sm text-gray-600">Make your profile visible to recruiters and employers</p>
                </div>
                <Switch
                  checked={profile.isPublic}
                  onCheckedChange={(checked) => setProfile({ ...profile, isPublic: checked })}
                />
              </div>

              <div>
                <label className="text-sm font-medium">Salary Expectation</label>
                <Input
                  value={profile.salaryExpectation}
                  onChange={(e) => setProfile({ ...profile, salaryExpectation: e.target.value })}
                  placeholder="e.g., $120,000 - $150,000"
                />
              </div>

              <div>
                <label className="text-sm font-medium">Preferred Locations</label>
                <div className="mt-2 space-y-2">
                  {profile.preferredLocations.map((location, index) => (
                    <div key={index} className="flex items-center justify-between p-2 border rounded">
                      <span>{location}</span>
                      <Button variant="ghost" size="icon">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <div className="flex space-x-2">
                    <Input placeholder="Add a preferred location" />
                    <Button size="sm">
                      <Plus className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

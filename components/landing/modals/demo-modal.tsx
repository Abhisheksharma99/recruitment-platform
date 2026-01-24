"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { X, Play, Brain, Calendar as CalendarIcon, BarChart3, Users } from "lucide-react"

interface DemoModalProps {
  isOpen: boolean
  onClose: () => void
  demoStep: number
  setDemoStep: (step: number) => void
  isPlaying: boolean
  setIsPlaying: (playing: boolean) => void
  apiProgress: number
  setApiProgress: (progress: number) => void
  candidateStages: any
  setCandidateStages: (stages: any) => void
  draggedCandidate: any
  setDraggedCandidate: (candidate: any) => void
  handleDragStart: (e: any, candidate: any) => void
  handleDragOver: (e: any) => void
  handleDrop: (e: any, targetStage: string) => void
  startDemo: () => void
  nextDemoStep: () => void
  prevDemoStep: () => void
  pipelineMetrics: any[]
  demoSteps: any[]
}

export function DemoModal({
  isOpen,
  onClose,
  demoStep,
  isPlaying,
  apiProgress,
  candidateStages,
  handleDragStart,
  handleDragOver,
  handleDrop,
  startDemo,
  nextDemoStep,
  prevDemoStep,
  pipelineMetrics,
  demoSteps,
}: DemoModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white/95 dark:bg-gray-800/95 backdrop-blur-md rounded-lg w-full max-w-6xl mx-auto max-h-[95vh] overflow-y-auto border border-white/20">
        <div className="p-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Interactive HRM Demo</h3>
              <p className="text-gray-600 dark:text-gray-300 mt-1">Experience the power of AI-driven recruitment</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-10 w-10 p-0"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          {!isPlaying ? (
            <div className="text-center py-12">
              <div
                className="w-24 h-24 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6 hover:scale-110 transition-transform cursor-pointer"
                onClick={startDemo}
              >
                <Play className="h-12 w-12 text-white ml-1" />
              </div>
              <h4 className="text-xl font-semibold mb-4">Ready to see HRM in action?</h4>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                Experience our AI-powered recruitment platform with interactive demos showcasing real-time candidate
                processing, drag-and-drop pipeline management, and intelligent analytics.
              </p>
              <Button
                onClick={startDemo}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
              >
                Start Interactive Demo
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Demo Navigation */}
              <div className="flex items-center justify-between bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 p-4 rounded-lg">
                <Button variant="outline" onClick={prevDemoStep} disabled={demoStep === 1}>
                  Previous
                </Button>
                <div className="flex space-x-2">
                  {demoSteps.map((_, i) => (
                    <div
                      key={i}
                      className={`w-3 h-3 rounded-full transition-colors ${
                        i + 1 === demoStep ? "bg-blue-600" : "bg-gray-300"
                      }`}
                    />
                  ))}
                </div>
                <Button variant="outline" onClick={nextDemoStep} disabled={demoStep === 4}>
                  Next
                </Button>
              </div>

              {/* Demo Content */}
              <div className="min-h-[500px] bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
                {demoStep === 1 && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="text-center">
                      <h4 className="text-xl font-semibold mb-4 flex items-center justify-center">
                        <Brain className="h-6 w-6 mr-2 text-blue-600" />
                        AI Resume Analysis in Progress
                      </h4>
                      <div className="max-w-md mx-auto bg-white dark:bg-gray-800 p-6 rounded-lg shadow-lg">
                        <div className="mb-4">
                          <div className="flex justify-between text-sm mb-2">
                            <span className="text-gray-600 dark:text-gray-300">Processing Resume...</span>
                            <span className="text-blue-600 font-semibold">{apiProgress}%</span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                            <div
                              className="bg-gradient-to-r from-blue-500 to-purple-500 h-3 rounded-full transition-all duration-300"
                              style={{ width: `${apiProgress}%` }}
                            ></div>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          Analyzing skills, experience, and compatibility...
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {demoStep === 2 && (
                  <div className="space-y-4">
                    <h4 className="text-xl font-semibold mb-4 flex items-center">
                      <Users className="h-6 w-6 mr-2 text-purple-600" />
                      Drag & Drop Pipeline Management
                    </h4>
                    <div className="grid grid-cols-4 gap-4">
                      {Object.entries(candidateStages).map(([stage, candidates]: [string, any]) => (
                        <div
                          key={stage}
                          className="bg-white dark:bg-gray-800 rounded-lg p-4 min-h-[300px]"
                          onDragOver={handleDragOver}
                          onDrop={(e) => handleDrop(e, stage)}
                        >
                          <h5 className="font-semibold mb-3 text-gray-900 dark:text-white">{stage}</h5>
                          <div className="space-y-2">
                            {candidates.map((candidate: any) => (
                              <Card
                                key={candidate.id}
                                className="p-3 cursor-move hover:shadow-lg transition-shadow"
                                draggable
                                onDragStart={(e) => handleDragStart(e, candidate)}
                              >
                                <p className="font-semibold text-sm">{candidate.name}</p>
                                <Badge className="mt-1 text-xs">Score: {candidate.score}</Badge>
                              </Card>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {demoStep === 3 && (
                  <div className="space-y-4">
                    <h4 className="text-xl font-semibold mb-4 flex items-center">
                      <BarChart3 className="h-6 w-6 mr-2 text-green-600" />
                      Live Analytics & Insights
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {pipelineMetrics.map((metric, index) => (
                        <Card key={index} className="p-4 text-center">
                          <div className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-1">
                            {metric.count}
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">{metric.stage}</div>
                          <div className={`h-2 ${metric.color} rounded-full mt-2`}></div>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {demoStep === 4 && (
                  <div className="text-center py-12">
                    <CalendarIcon className="h-16 w-16 text-blue-600 mx-auto mb-4" />
                    <h4 className="text-2xl font-semibold mb-4">AI Interview Assistant</h4>
                    <p className="text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
                      Smart scheduling and interview preparation with personalized questions and candidate insights.
                      Coming soon in the full platform!
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

"use client"

import { useState } from "react"
import { DragDropContext, Droppable, Draggable } from "react-beautiful-dnd"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { MoreHorizontal, User } from "lucide-react"
import { motion } from "framer-motion"

interface Application {
  id: string
  candidateId: string
  jobId: string
  status: string
  appliedAt: string
  pipeline: {
    stage: string
    notes: string
  }
}

interface PipelineBoardProps {
  applications: Application[]
}

const stages = [
  { id: "applied", title: "Applied", color: "bg-blue-100 text-blue-800" },
  { id: "screening", title: "Screening", color: "bg-yellow-100 text-yellow-800" },
  { id: "interview", title: "Interview", color: "bg-purple-100 text-purple-800" },
  { id: "offer", title: "Offer", color: "bg-green-100 text-green-800" },
  { id: "rejected", title: "Rejected", color: "bg-red-100 text-red-800" },
]

export function PipelineBoard({ applications }: PipelineBoardProps) {
  const [items, setItems] = useState(() => {
    const grouped: { [key: string]: Application[] } = {}
    stages.forEach((stage) => {
      grouped[stage.id] = applications.filter((app) => app.pipeline?.stage === stage.id || app.status === stage.id)
    })
    return grouped
  })

  const handleDragEnd = (result: any) => {
    if (!result.destination) return

    const { source, destination } = result

    if (source.droppableId !== destination.droppableId) {
      const sourceItems = [...items[source.droppableId]]
      const destItems = [...items[destination.droppableId]]
      const [removed] = sourceItems.splice(source.index, 1)

      // Update the application stage
      removed.pipeline.stage = destination.droppableId
      removed.status = destination.droppableId

      destItems.splice(destination.index, 0, removed)

      setItems({
        ...items,
        [source.droppableId]: sourceItems,
        [destination.droppableId]: destItems,
      })

      // In a real app, you'd update the backend here
      console.log(`Moved application ${removed.id} to ${destination.droppableId}`)
    } else {
      const stageItems = [...items[source.droppableId]]
      const [removed] = stageItems.splice(source.index, 1)
      stageItems.splice(destination.index, 0, removed)

      setItems({
        ...items,
        [source.droppableId]: stageItems,
      })
    }
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="flex gap-6 overflow-x-auto pb-4">
        {stages.map((stage) => (
          <div key={stage.id} className="flex-shrink-0 w-80">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900 dark:text-white">{stage.title}</h3>
              <Badge variant="secondary" className={stage.color}>
                {items[stage.id]?.length || 0}
              </Badge>
            </div>

            <Droppable droppableId={stage.id}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={`min-h-[200px] p-2 rounded-lg border-2 border-dashed transition-colors ${
                    snapshot.isDraggingOver ? "border-primary bg-primary/5" : "border-gray-200 dark:border-gray-700"
                  }`}
                >
                  <div className="space-y-3">
                    {items[stage.id]?.map((application, index) => (
                      <Draggable key={application.id} draggableId={application.id} index={index}>
                        {(provided, snapshot) => (
                          <motion.div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={`${snapshot.isDragging ? "rotate-2 shadow-lg" : ""}`}
                          >
                            <Card className="cursor-move hover:shadow-md transition-shadow">
                              <CardHeader className="pb-2">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Avatar className="h-8 w-8">
                                      <AvatarImage src="/placeholder.svg" />
                                      <AvatarFallback>
                                        <User className="h-4 w-4" />
                                      </AvatarFallback>
                                    </Avatar>
                                    <div>
                                      <CardTitle className="text-sm">Jane Doe</CardTitle>
                                      <p className="text-xs text-gray-600">Senior Developer</p>
                                    </div>
                                  </div>
                                  <Button variant="ghost" size="icon" className="h-6 w-6">
                                    <MoreHorizontal className="h-3 w-3" />
                                  </Button>
                                </div>
                              </CardHeader>
                              <CardContent className="pt-0">
                                <div className="text-xs text-gray-500">
                                  Applied {new Date(application.appliedAt).toLocaleDateString()}
                                </div>
                                {application.pipeline?.notes && (
                                  <div className="mt-2 text-xs text-gray-600 bg-gray-50 dark:bg-gray-800 p-2 rounded">
                                    {application.pipeline.notes}
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          </motion.div>
                        )}
                      </Draggable>
                    ))}
                  </div>
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </div>
        ))}
      </div>
    </DragDropContext>
  )
}

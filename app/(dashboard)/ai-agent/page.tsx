import { AgentChat } from "@/components/ai/agent-chat";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bot, Search, FileText, Users, Zap } from "lucide-react";

export default function AIAgentPage() {
  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-3">
          <Bot className="h-8 w-8" />
          AI Recruitment Agent
        </h1>
        <p className="text-muted-foreground">
          AG-UI powered AI agent with real-time streaming and automatic UI actions. Search for candidates and watch the agent navigate your application.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Agent Capabilities */}
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Zap className="h-5 w-5" />
                Agent Capabilities
              </CardTitle>
              <CardDescription>
                What our AI agents can help you with
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <Search className="h-5 w-5 text-blue-500 mt-0.5" />
                  <div>
                    <h4 className="font-medium">Smart Search & Navigate</h4>
                    <p className="text-sm text-muted-foreground">
                      Find candidates and automatically navigate to show results in the UI
                    </p>
                    <Badge variant="secondary" className="mt-1">AG-UI Actions</Badge>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <FileText className="h-5 w-5 text-green-500 mt-0.5" />
                  <div>
                    <h4 className="font-medium">Resume Processing</h4>
                    <p className="text-sm text-muted-foreground">
                      Parse resume files and automatically create candidate profiles
                    </p>
                    <Badge variant="secondary" className="mt-1">resume_processor</Badge>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Users className="h-5 w-5 text-purple-500 mt-0.5" />
                  <div>
                    <h4 className="font-medium">Smart Matching</h4>
                    <p className="text-sm text-muted-foreground">
                      Match candidates to job openings based on requirements and skills
                    </p>
                    <Badge variant="secondary" className="mt-1">auto-detect</Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Usage Examples</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div className="p-2 bg-muted rounded">
                  <strong>Search:</strong> "Find all React developers with 5+ years experience"
                </div>
                <div className="p-2 bg-muted rounded">
                  <strong>Match:</strong> "Who are the best candidates for Senior Frontend role?"
                </div>
                <div className="p-2 bg-muted rounded">
                  <strong>Process:</strong> "Parse this resume file" + upload file
                </div>
                <div className="p-2 bg-muted rounded">
                  <strong>Filter:</strong> "Show me candidates in San Francisco"
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Features</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                  Real-time SSE streaming
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                  Automatic UI navigation
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                  AG-UI protocol events
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                  Interactive result display
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                  Live candidate previews
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Chat Interface */}
        <div className="lg:col-span-2">
          <AgentChat />
        </div>
      </div>
    </div>
  );
}
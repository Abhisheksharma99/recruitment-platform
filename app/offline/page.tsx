"use client"

import { WifiOff, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function OfflinePage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gradient-to-b from-background to-muted/20">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <WifiOff className="h-8 w-8 text-muted-foreground" />
          </div>
          <CardTitle className="text-2xl sm:text-2xl sm:text-3xl">You're Offline</CardTitle>
          <CardDescription className="text-sm sm:text-base">
            It looks like you've lost your internet connection
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center text-sm text-muted-foreground">
            <p>Please check your internet connection and try again.</p>
            <p className="mt-2">Some features may still be available offline.</p>
          </div>

          <Button
            onClick={() => window.location.reload()}
            className="w-full"
            size="lg"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>

          <div className="pt-4 border-t">
            <h3 className="font-semibold text-sm mb-2">While offline, you can:</h3>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
              <li>View previously loaded pages</li>
              <li>Access cached candidate data</li>
              <li>Review saved job postings</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      <p className="mt-6 text-xs text-muted-foreground text-center max-w-md">
        NCHRecruitPro works best with an active internet connection.
        Some features require online access.
      </p>
    </div>
  )
}

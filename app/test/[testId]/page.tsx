import { ModernTestTakingPage } from "@/components/tests/modern-test-taking-page"

interface TestPageProps {
  params: Promise<{
    testId: string
  }>
}

export default async function TestPage({ params }: TestPageProps) {
  const { testId } = await params
  return <ModernTestTakingPage testId={testId} />
}

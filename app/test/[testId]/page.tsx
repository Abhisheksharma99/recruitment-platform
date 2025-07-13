import { TestTakingPage } from "@/components/tests/test-taking-page"

interface TestPageProps {
  params: {
    testId: string
  }
}

export default function TestPage({ params }: TestPageProps) {
  return <TestTakingPage testId={params.testId} />
}

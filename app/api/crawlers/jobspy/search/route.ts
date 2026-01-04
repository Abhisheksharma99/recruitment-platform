import { NextRequest, NextResponse } from 'next/server';

const JOBSPY_SERVICE_URL = process.env.JOBSPY_SERVICE_URL || 'http://localhost:5002';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const response = await fetch(`${JOBSPY_SERVICE_URL}/search-jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        { error: `JobSpy service error: ${error}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('JobSpy search error:', error);
    return NextResponse.json(
      { error: 'Failed to search jobs', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';

const JOBSPY_SERVICE_URL = process.env.JOBSPY_SERVICE_URL || 'http://localhost:5002';

export async function GET(request: NextRequest) {
  try {
    const response = await fetch(`${JOBSPY_SERVICE_URL}/health`, {
      method: 'GET',
    });

    if (!response.ok) {
      return NextResponse.json(
        { status: 'unhealthy', error: 'Service not responding' },
        { status: 503 }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('JobSpy health check error:', error);
    return NextResponse.json(
      { status: 'unhealthy', error: 'Service unavailable', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 503 }
    );
  }
}

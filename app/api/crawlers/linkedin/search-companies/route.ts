import { NextRequest, NextResponse } from 'next/server';

const LINKEDIN_CRAWLER_URL = process.env.LINKEDIN_CRAWLER_URL || 'http://localhost:5004';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const response = await fetch(`${LINKEDIN_CRAWLER_URL}/search-companies-hiring`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        { error: `LinkedIn crawler error: ${error}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('LinkedIn search companies error:', error);
    return NextResponse.json(
      { error: 'Failed to search companies', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';

const API_LEAD_GEN_URL = process.env.API_LEAD_GEN_URL || 'http://localhost:5001';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const response = await fetch(`${API_LEAD_GEN_URL}/crawl-reddit-hiring`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        { error: `API Lead Gen service error: ${error}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Reddit crawl error:', error);
    return NextResponse.json(
      { error: 'Failed to crawl Reddit', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

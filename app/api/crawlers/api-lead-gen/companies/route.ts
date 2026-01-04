import { NextRequest, NextResponse } from 'next/server';

const API_LEAD_GEN_URL = process.env.API_LEAD_GEN_URL || 'http://localhost:5001';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = searchParams.get('limit') || '20';

    const response = await fetch(`${API_LEAD_GEN_URL}/get-companies-hiring?limit=${limit}`, {
      method: 'GET',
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
    console.error('Get companies error:', error);
    return NextResponse.json(
      { error: 'Failed to get companies', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth-middleware';
import { database } from '@/lib/database';

// Force dynamic rendering for routes that use request.cookies
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  // Authenticate admin user
  const authResult = await requireAdminAuth(request);
  if (authResult instanceof NextResponse) {
    return authResult;
  }
  try {
    const stats = await database.getStats();
    return NextResponse.json(stats);
  } catch (error) {
    console.error('Get stats error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { message: "Failed to fetch stats", error: errorMessage },
      { status: 500 }
    );
  }
}
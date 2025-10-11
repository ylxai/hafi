import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth-middleware';
import { database } from '@/lib/database';

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  // Authenticate admin user
  const authResult = await requireAdminAuth(request);
  if (authResult instanceof NextResponse) {
    return authResult;
  }
  try {
    const body = await request.json();
    const { is_active } = body;

    const updatedPackage = await database.togglePricingPackageActive(params.id, is_active);
    return NextResponse.json(updatedPackage);
  } catch (error) {
    console.error('Error toggling package active status:', error);
    return NextResponse.json(
      { error: 'Failed to toggle package active status' },
      { status: 500 }
    );
  }
}
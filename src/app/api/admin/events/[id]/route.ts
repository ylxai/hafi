import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth-middleware';
import { database } from '@/lib/database';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Authenticate admin user
  const authResult = await requireAdminAuth(request);
  if (authResult instanceof NextResponse) {
    return authResult;
  }
  try {
    const { id: eventId } = await params;
    const body = await request.json();
    
    await database.updateEvent(eventId, {
      name: body.name,
      date: body.date,
      access_code: body.accessCode || body.access_code,
      is_premium: body.isPremium || body.is_premium,
      status: body.status,
    });
    
    return NextResponse.json({ success: true, message: "Event updated successfully" });
  } catch (error) {
    console.error('Update event error:', error);
    return NextResponse.json(
      { message: "Failed to update event", error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Authenticate admin user
  const authResult = await requireAdminAuth(request);
  if (authResult instanceof NextResponse) {
    return authResult;
  }
  try {
    const { id: eventId } = await params;
    
    await database.deleteEvent(eventId);
    
    return NextResponse.json({ message: "Event deleted successfully" });
  } catch (error) {
    console.error('Delete event error:', error);
    return NextResponse.json(
      { message: "Failed to delete event", error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 400 }
    );
  }
}
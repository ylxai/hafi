import { NextResponse } from 'next/server';
import { createDefaultAdminUsers } from '@/lib/auth';

export async function POST() {
  try {
    await createDefaultAdminUsers();
    return NextResponse.json({ 
      success: true, 
      message: 'Admin users initialized successfully' 
    });
  } catch (error) {
    console.error('Admin initialization error:', error);
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }, { status: 500 });
  }
}
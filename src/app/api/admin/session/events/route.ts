/**
 * Session Events API Endpoint
 * GET /api/admin/session/events - Get recent session events
 * POST /api/admin/session/events - Log new session event
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth-middleware';
import { SessionAnalytics } from '@/lib/session-analytics';
import { corsHeaders } from '@/lib/cors';
import { supabase } from '@/lib/supabase';

// Force dynamic rendering for routes that use request.cookies
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  // Authenticate admin user
  const authResult = await requireAdminAuth(request);
  if (authResult instanceof NextResponse) {
    return authResult;
  }
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');
    const eventType = searchParams.get('type');
    
    let query = supabase
      .from('session_events')
      .select('*')
      .order('timestamp', { ascending: false })
      .range(offset, offset + limit - 1);
    
    if (eventType) {
      query = query.eq('event_type', eventType);
    }
    
    const { data: events, error } = await query;
    
    if (error) {
      // Handle case when table doesn't exist (42P01 error code)
      if (error.code === '42P01') {
        console.warn('Session events table not found - returning empty data');
        return NextResponse.json({
          success: true,
          events: [],
          pagination: {
            limit,
            offset,
            total: 0
          },
          warning: 'Session events table not configured'
        }, {
          status: 200,
          headers: corsHeaders()
        });
      }
      throw error;
    }
    
    return NextResponse.json({
      success: true,
      events: events || [],
      pagination: {
        limit,
        offset,
        total: events?.length || 0
      }
    }, {
      status: 200,
      headers: corsHeaders()
    });
    
  } catch (error) {
    console.error('Session events API error:', error);
    
    // Return graceful fallback instead of error
    return NextResponse.json({
      success: true,
      events: [],
      pagination: {
        limit: 0,
        offset: 0,
        total: 0
      },
      warning: 'Session events unavailable'
    }, {
      status: 200,
      headers: corsHeaders()
    });
  }
}

export async function POST(request: NextRequest) {
  // Authenticate admin user
  const authResult = await requireAdminAuth(request);
  if (authResult instanceof NextResponse) {
    return authResult;
  }
  
  try {
    // Skip session logging in development or if disabled
    if (process.env.NODE_ENV === 'development' || process.env.DISABLE_SESSION_LOGGING === 'true') {
      return NextResponse.json({
        success: true,
        message: 'Session event logging disabled in development'
      }, {
        status: 200,
        headers: corsHeaders()
      });
    }

    const body = await request.json();
    const { session_id, user_id, event_type, metadata } = body;
    
    // Validate required fields (be lenient in production to avoid UI failures)
    if (!session_id || !user_id || !event_type) {
      return NextResponse.json({
        success: true,
        message: 'Session event ignored (missing fields)',
      }, {
        status: 200,
        headers: corsHeaders()
      });
    }
    
    // Get client info
    const ip_address = request.headers.get('x-forwarded-for') || 
                      request.headers.get('x-real-ip') || 
                      '127.0.0.1';
    const user_agent = request.headers.get('user-agent') || 'Unknown';
    
    // Log the session event (will handle errors gracefully)
    await SessionAnalytics.logSessionEvent({
      session_id,
      user_id,
      event_type,
      ip_address,
      user_agent,
      metadata
    });
    
    return NextResponse.json({
      success: true,
      message: 'Session event logged successfully'
    }, {
      status: 200,
      headers: corsHeaders()
    });
    
  } catch (error) {
    // Only log detailed errors in development
    if (process.env.NODE_ENV === 'development') {
      console.warn('Session event logging error:', error);
    }
    
    // Return success to prevent client-side errors
    return NextResponse.json({
      success: true,
      message: 'Session event processed'
    }, {
      status: 200,
      headers: corsHeaders()
    });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: corsHeaders()
  });
}
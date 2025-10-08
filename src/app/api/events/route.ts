import { NextRequest, NextResponse } from 'next/server';
import { database } from '@/lib/database';
import { handleApiError, successResponse, validateRequiredFields, createValidationError } from '@/lib/api-error-handler';

export async function GET(request: NextRequest) {
  try {
    // Check if this is a request for homepage (lightweight version)
    const url = new URL(request.url);
    const isHomepage = url.searchParams.get('homepage') === 'true';
    
    const events = isHomepage 
      ? await database.getHomepageEvents()
      : await database.getEvents();
    
    return NextResponse.json(events, {
      headers: {
        'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600', // 30 minutes cache untuk homepage
        'ETag': `"homepage-events-${Date.now()}"`, // Simple ETag
      },
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/events');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate required fields using standardized helper
    const validation = validateRequiredFields(body, ['name', 'date']);
    if (!validation.isValid) {
      return createValidationError(validation.missingFields);
    }

    const event = await database.createEvent({
      name: body.name,
      date: body.date,
      access_code: body.accessCode || body.access_code,
      is_premium: body.isPremium || body.is_premium || false,
    });
    
    return successResponse(event, 201);
  } catch (error) {
    return handleApiError(error, 'POST /api/events');
  }
} 